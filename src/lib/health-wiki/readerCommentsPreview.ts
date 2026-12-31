// Server-only stand-in for the backend's reader comments, used when no backend is configured (local preview, the example
// contributor area). Kept in memory, with the same rules, so the pages can be tried end to end. Never used in production.

import { randomUUID } from "crypto";
import { BODY_MAX, BODY_MIN, NAME_MAX, NAME_MIN, NO_CONTACT_DETAILS, hasContactDetail, type ReaderComment, type ReaderCommentsData, type ReaderReply } from "./readerComments";

interface Row extends ReaderComment { slug: string; visitor: string; reports: Set<string>; seen: number }
interface Store { rows: Row[]; off: Set<string> }

const g = globalThis as unknown as { __hwReaderComments?: Store };
const seed = (): Store => ({
  off: new Set(),
  rows: [
    { id: "rc-1", slug: "silent-heart-attack", name: "Sunita", body: "My father had only tiredness and sweating. Thank you for writing this clearly.", createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString(), held: false, replies: [], visitor: "seed-1", reports: new Set(), seen: 0 },
    { id: "rc-2", slug: "silent-heart-attack", name: "Arif K", body: "Does this apply to people with diabetes too?", createdAt: new Date(Date.now() - 86_400_000).toISOString(), held: false, replies: [], visitor: "seed-2", reports: new Set(["seed-3"]), seen: 0 },
    { id: "rc-3", slug: "cholesterol-what-to-eat", name: "Angry reader", body: "This is a scam.", createdAt: new Date(Date.now() - 3_600_000).toISOString(), held: true, replies: [], visitor: "seed-4", reports: new Set(), seen: 0 },
  ],
});
const store = () => (g.__hwReaderComments ??= seed());
export const resetReaderCommentsPreview = () => { g.__hwReaderComments = seed(); };

export class PreviewError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const BLOCKED = ["scam", "fraud", "idiot", "quack"];
const view = (r: Row, forPeople: boolean, title?: (slug: string) => { title: string; type: string } | null): ReaderComment => ({
  id: r.id, name: r.name, body: r.body, createdAt: r.createdAt, held: r.held, replies: r.replies,
  ...(forPeople ? { articleSlug: r.slug, articleTitle: title?.(r.slug)?.title ?? r.slug, articleType: title?.(r.slug)?.type ?? "MEDICAL", newReports: Math.max(0, r.reports.size - r.seen) } : {}),
});

export function listReaderComments(slug: string): ReaderCommentsData {
  const s = store();
  return { open: !s.off.has(slug), comments: s.rows.filter((r) => r.slug === slug && !r.held).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((r) => view(r, false)) };
}

export function addReaderComment(slug: string, visitor: string, nameIn: string, bodyIn: string): { message: string; comment: ReaderComment } {
  const s = store();
  if (s.off.has(slug)) throw new PreviewError(403, "Comments are closed on this article.");
  const name = nameIn.replace(/\s+/g, " ").trim();
  const body = bodyIn.trim();
  if (name.length < NAME_MIN || name.length > NAME_MAX || hasContactDetail(name)) throw new PreviewError(400, `Enter your name (${NAME_MIN} to ${NAME_MAX} letters, no web addresses or numbers to call).`);
  if (body.length < BODY_MIN || body.length > BODY_MAX) throw new PreviewError(400, `Write a comment of ${BODY_MIN} to ${BODY_MAX} characters.`);
  if (hasContactDetail(body)) throw new PreviewError(400, NO_CONTACT_DETAILS);
  const recent = s.rows.filter((r) => r.visitor === visitor && Date.now() - new Date(r.createdAt).getTime() < 3_600_000);
  const same = recent.find((r) => r.slug === slug && r.body === body);
  if (!same) {
    if (recent.some((r) => Date.now() - new Date(r.createdAt).getTime() < 60_000)) throw new PreviewError(429, "Please wait a minute before commenting again.");
    if (recent.length >= 5) throw new PreviewError(429, "You have commented a lot in the last hour. Please try again later.");
  }
  const words = new Set(`${name} ${body}`.toLowerCase().split(/[^a-z0-9]+/));
  const row: Row = same ?? { id: randomUUID(), slug, name, body, createdAt: new Date().toISOString(), held: BLOCKED.some((w) => words.has(w)), replies: [], visitor, reports: new Set(), seen: 0 };
  if (!same) s.rows.push(row);
  return { message: row.held ? "Thank you. Your comment will show once it has been checked." : "Your comment is posted.", comment: view(row, false) };
}

export function reportReaderComment(slug: string, id: string, visitor: string): { message: string } {
  const row = store().rows.find((r) => r.slug === slug && !r.held && (r.id === id || r.replies.some((x) => x.id === id)));
  if (!row) throw new PreviewError(404, "Comment not found.");
  row.reports.add(visitor);
  return { message: "Thank you. The people who look after this article have been told." };
}

// The article's people. `slugs` are the articles the signed-in person wrote, co-wrote or reviewed.
export function readerCommentsFor(slugs: { slug: string; title: string; type: string }[]): ReaderCommentsData {
  const by = new Map(slugs.map((a) => [a.slug, a]));
  const rows = store().rows.filter((r) => by.has(r.slug));
  const needs = (r: Row) => (r.held ? 2 : r.reports.size > r.seen ? 1 : 0);
  rows.sort((a, b) => needs(b) - needs(a) || b.createdAt.localeCompare(a.createdAt));
  return { open: true, waiting: rows.filter((r) => needs(r) > 0).length, comments: rows.map((r) => view(r, true, (slug) => by.get(slug) ?? null)) };
}

export function actOnReaderComment(slugs: { slug: string; title: string; type: string }[], id: string, what: string, who: { name: string; role: ReaderReply["role"] }, body?: string): ReaderComment {
  const by = new Map(slugs.map((a) => [a.slug, a]));
  const row = store().rows.find((r) => r.id === id && by.has(r.slug));
  if (!row) throw new PreviewError(404, "Comment not found.");
  if (what === "allow") row.held = false;
  else if (what === "seen") row.seen = row.reports.size;
  else if (what === "reply") {
    if (row.held) throw new PreviewError(409, "Allow the comment first, then reply to it.");
    const text = (body ?? "").trim();
    if (text.length < BODY_MIN || text.length > 1500) throw new PreviewError(400, `Write a reply of ${BODY_MIN} to 1500 characters.`);
    row.replies = [...row.replies, { id: randomUUID(), name: who.name, role: who.role, body: text, createdAt: new Date().toISOString() }];
  } else throw new PreviewError(400, "Unknown action.");
  return view(row, true, (slug) => by.get(slug) ?? null);
}

export function switchReaderComments(slug: string, off: boolean): ReaderCommentsData {
  const s = store();
  if (off) s.off.add(slug); else s.off.delete(slug);
  return { open: !off, comments: [] };
}
export const readerCommentsOff = (slug: string) => store().off.has(slug);
