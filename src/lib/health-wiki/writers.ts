import type { ArticlePerson, HealthArticle } from "./types";

// A writer's public page lives at /writers/{name}-{short id}, for example /writers/neha-verma-3f2a9c1e. The short id (the first eight
// letters and digits of the person's id) is what finds the person; the name is there for people and search engines to read. A page
// exists for everyone named on a published article as its writer or its reviewing doctor, except the NexEagle team account.

export interface Writer {
  person: ArticlePerson;
  /** Published articles this person wrote, newest first. */
  written: HealthArticle[];
  /** Published medical articles this person reviewed and did not write, newest first. */
  reviewed: HealthArticle[];
}

const nameSlug = (name: string) =>
  name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/g, "");

/** The eight characters that find the person: the start of their id, letters and digits only. */
export const writerKey = (id: string) => id.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8);

/** True for a person who has a public page. The team account is not a person. */
export const hasWriterPage = (p: ArticlePerson | null | undefined): p is ArticlePerson => !!p && p.kind !== "STAFF" && writerKey(p.id).length > 0;

/** The person's public page, or null when they have none. */
export function writerPath(p: ArticlePerson | null | undefined): string | null {
  if (!hasWriterPage(p)) return null;
  const name = nameSlug(p.name);
  return `/writers/${name ? `${name}-` : ""}${writerKey(p.id)}`;
}

/** Everyone with a public page, each with their articles. `articles` must be newest first (getPublishedArticles is). */
export function collectWriters(articles: HealthArticle[]): Writer[] {
  const byKey = new Map<string, Writer>();
  const entry = (p: ArticlePerson): Writer => {
    const key = writerKey(p.id);
    let w = byKey.get(key);
    if (!w) { w = { person: p, written: [], reviewed: [] }; byKey.set(key, w); }
    // The reviewer's details carry the registration; keep whichever copy says more.
    else if (!w.person.registrationNumber && p.registrationNumber) w.person = { ...w.person, ...p };
    return w;
  };
  for (const a of articles) {
    if (hasWriterPage(a.author)) entry(a.author).written.push(a);
    // A co-author wrote it too.
    for (const co of a.coAuthors ?? []) if (hasWriterPage(co) && (!a.author || writerKey(a.author.id) !== writerKey(co.id))) entry(co).written.push(a);
    if (hasWriterPage(a.reviewer) && (!a.author || writerKey(a.author.id) !== writerKey(a.reviewer.id))) entry(a.reviewer).reviewed.push(a);
  }
  return Array.from(byKey.values());
}

/** The person behind a /writers/{param} address, and the address their page is really at (the name in it may be out of date). */
export function findWriter(articles: HealthArticle[], param: string): { writer: Writer; path: string } | null {
  const key = param.toLowerCase().split("-").pop() ?? "";
  if (!/^[a-z0-9]{1,8}$/.test(key)) return null;
  const writer = collectWriters(articles).find((w) => writerKey(w.person.id) === key);
  const path = writer ? writerPath(writer.person) : null;
  return writer && path ? { writer, path } : null;
}

/** Published articles written or reviewed by the doctor with this directory id, newest first. */
export function articlesByDoctor(articles: HealthArticle[], doctorId: string): { articles: HealthArticle[]; path: string | null } {
  const mine = (p: ArticlePerson | null) => !!p?.doctorId && p.doctorId.toLowerCase() === doctorId.toLowerCase();
  const co = (a: HealthArticle) => (a.coAuthors ?? []).find(mine) ?? null;
  const list = articles.filter((a) => mine(a.author) || mine(a.reviewer) || co(a));
  const person = list.map((a) => (mine(a.author) ? a.author : mine(a.reviewer) ? a.reviewer : co(a))).find(Boolean) ?? null;
  return { articles: list, path: writerPath(person) };
}

/** "Product engineer, Northfield Health Systems" or "MBBS, MD • Urologist": the one line under the name. */
export function writerLine(p: ArticlePerson): string {
  const doctor = p.kind === "HOSPITAL_DOCTOR" || p.kind === "INDEPENDENT_DOCTOR";
  return doctor ? [p.qualification, p.speciality].filter(Boolean).join(" • ") : [p.roleTitle || p.speciality, p.organisation].filter(Boolean).join(", ");
}

/** The links to show, in a fixed order, each with the name on its button. */
export function writerLinks(p: ArticlePerson): { label: string; href: string }[] {
  const l = p.links;
  if (!l) return [];
  return [
    l.linkedin ? { label: "LinkedIn", href: l.linkedin } : null,
    l.orcid ? { label: "ORCID", href: `https://orcid.org/${l.orcid}` } : null,
    l.scholar ? { label: "Google Scholar", href: l.scholar } : null,
    l.website ? { label: "Website", href: l.website } : null,
  ].filter((x): x is { label: string; href: string } => x !== null);
}
