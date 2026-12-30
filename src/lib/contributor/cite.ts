// "Cite a source": a writer pastes a DOI, a PubMed number or a web address, and gets one reference line for the article's
// References box. A DOI is looked up at Crossref and a PubMed number at the US National Library of Medicine; both are open and need no
// key. Nothing about the writer is sent, only the id. A lookup that fails still gives a usable line (the address itself).

export type Source = { kind: "doi"; id: string } | { kind: "pmid"; id: string } | { kind: "url"; id: string } | { kind: "text"; id: string };

export interface Citation {
  /** One line for the References box: who, title, where, year, address. */
  line: string;
  /** The details were found. False means the line is only the address or the words that were pasted. */
  found: boolean;
}

/** What the writer pasted: a DOI (bare, or inside doi.org or another address), a PubMed number or address, a web address, or plain words. */
export function parseSource(input: string): Source | null {
  const v = input.trim();
  if (!v) return null;
  const pubmed = v.match(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d{1,9})/i) ?? v.match(/^pmid:?\s*(\d{1,9})$/i) ?? v.match(/^(\d{5,9})$/);
  if (pubmed) return { kind: "pmid", id: pubmed[1] };
  const doi = v.match(/\b(10\.\d{4,9}\/[^\s"<>]+)/);
  if (doi) return { kind: "doi", id: doi[1].replace(/[.,;)\]]+$/, "") };
  if (/^https:\/\/[^\s]+\.[^\s]+$/i.test(v)) return { kind: "url", id: v };
  if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(v)) return { kind: "url", id: `https://${v}` };
  return { kind: "text", id: v.replace(/\s+/g, " ").slice(0, 500) };
}

const clean = (s: unknown): string => (typeof s === "string" ? s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim() : "");
const stop = (s: string) => (s && !/[.?!]$/.test(s) ? `${s}.` : s);

/** "Verma N, Rahman A, Das M, et al." from up to three names. */
function authorsLine(names: string[]): string {
  const list = names.filter(Boolean);
  if (list.length === 0) return "";
  return list.length > 3 ? `${list.slice(0, 3).join(", ")}, et al.` : stop(list.join(", "));
}

const assemble = (parts: string[], address: string) => [...parts.map(clean).filter(Boolean).map(stop), address].join(" ");

/** A reference line from Crossref's answer for one DOI. Null when the answer holds no title. */
export function fromCrossref(data: unknown, doi: string): string | null {
  const m = ((data ?? {}) as { message?: Record<string, unknown> }).message ?? {};
  const title = clean(Array.isArray(m.title) ? m.title[0] : m.title);
  if (!title) return null;
  const authors = (Array.isArray(m.author) ? m.author : []).map((a) => {
    const p = (a ?? {}) as { family?: string; given?: string; name?: string };
    const initials = clean(p.given).split(/[\s.-]+/).filter(Boolean).map((w) => w[0].toUpperCase()).join("");
    return clean(p.family) ? `${clean(p.family)}${initials ? ` ${initials}` : ""}` : clean(p.name);
  });
  const journal = clean(Array.isArray(m["container-title"]) ? m["container-title"][0] : m["container-title"]) || clean(m.publisher);
  const dateParts = (m.issued as { "date-parts"?: unknown[][] } | undefined)?.["date-parts"]?.[0];
  const year = Array.isArray(dateParts) && typeof dateParts[0] === "number" ? String(dateParts[0]) : "";
  return assemble([authorsLine(authors), title, journal, year], `https://doi.org/${doi}`);
}

/** A reference line from PubMed's summary for one id. Null when the answer holds no title. */
export function fromPubmed(data: unknown, pmid: string): string | null {
  const r = (((data ?? {}) as { result?: Record<string, unknown> }).result?.[pmid] ?? {}) as Record<string, unknown>;
  const title = clean(r.title);
  if (!title) return null;
  const authors = (Array.isArray(r.authors) ? r.authors : []).map((a) => clean((a as { name?: string })?.name));
  const year = (clean(r.pubdate).match(/\b(19|20)\d{2}\b/) ?? [""])[0];
  return assemble([authorsLine(authors), title, clean(r.fulljournalname) || clean(r.source), year], `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`);
}

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

/** Looks the source up. Never throws: when the lookup cannot be done, the line is the address (or the words) as pasted. */
export async function lookupCitation(input: string, fetchImpl: Fetcher = fetch, siteUrl = "https://doctordekho.nexeagle.com"): Promise<Citation | null> {
  const src = parseSource(input);
  if (!src) return null;
  if (src.kind === "url" || src.kind === "text") return { line: src.id, found: false };
  const fallback = src.kind === "doi" ? `https://doi.org/${src.id}` : `https://pubmed.ncbi.nlm.nih.gov/${src.id}/`;
  const url = src.kind === "doi"
    ? `https://api.crossref.org/works/${encodeURIComponent(src.id)}`
    : `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${src.id}`;
  try {
    const res = await fetchImpl(url, { headers: { Accept: "application/json", "User-Agent": `DoctorDekhoHealthWiki/1.0 (${siteUrl})` }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return { line: fallback, found: false };
    const data: unknown = await res.json();
    const line = src.kind === "doi" ? fromCrossref(data, src.id) : fromPubmed(data, src.id);
    return line ? { line, found: true } : { line: fallback, found: false };
  } catch {
    return { line: fallback, found: false };
  }
}

/** Adds a line to the References text and says which number it has. A line already listed keeps its number and is not added twice. */
export function addReference(references: string, line: string): { references: string; number: number } {
  const lines = references.split("\n").map((l) => l.trim()).filter(Boolean);
  const at = lines.findIndex((l) => l.toLowerCase() === line.trim().toLowerCase());
  if (at >= 0) return { references: lines.join("\n"), number: at + 1 };
  lines.push(line.trim());
  return { references: lines.join("\n"), number: lines.length };
}
