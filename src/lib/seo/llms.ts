// /llms.txt: a plain guide to Doctor Dekho for AI assistants (llmstxt.org format), built from the same pages the sitemap
// lists, so it never names a page that is empty or gone. English pages only; Hindi pages are said to exist under /hi/.

export interface LlmsInput {
  siteUrl: string;
  /** Full URLs from the sitemap. */
  urls: string[];
  /** Town address part → town name, e.g. purnea-bihar → Purnea. */
  towns: Record<string, string>;
  /** Speciality address part → name, e.g. urology → Urology. */
  specialties: Record<string, string>;
  articles: { title: string; description: string; path: string }[];
  /** Facts the team added in the CMS (Manage Website → Pages → llms.txt lines), one per line. */
  notes?: string | null;
}

/** The CMS's llms.txt lines, cleaned: no headings, no empty lines, at most 40 lines of 400 characters. */
export function noteLines(notes?: string | null): string[] {
  return (notes ?? "").split("\n").map((l) => l.replace(/^[#>\-*\s]+/, "").replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 40).map((l) => l.slice(0, 400));
}

const cap = (slug: string) => slug.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
const MAX_PER_TOWN = 25;

export function llmsTxt(i: LlmsInput): string {
  const base = i.siteUrl.replace(/\/+$/, "");
  const paths = Array.from(new Set(i.urls.map((u) => u.replace(base, "") || "/"))).filter((p) => !p.startsWith("/hi/") && p !== "/hi");
  const byTown = new Map<string, { specialties: string[]; conditions: string[] }>();
  const town = (id: string) => {
    if (!byTown.has(id)) byTown.set(id, { specialties: [], conditions: [] });
    return byTown.get(id)!;
  };
  for (const p of paths) {
    const seg = p.split("/").filter(Boolean);
    if (seg.length === 3 && seg[0] === "specialties") town(seg[2]).specialties.push(p);
    else if (seg.length === 3 && seg[0] === "conditions") town(seg[2]).conditions.push(p);
  }
  const towns = Array.from(byTown.entries()).sort((a, b) => b[1].specialties.length + b[1].conditions.length - a[1].specialties.length - a[1].conditions.length);
  const name = (id: string) => i.towns[id] ?? cap(id.replace(/-[a-z]+$/, ""));
  const lines: string[] = [];
  lines.push("# Doctor Dekho", "");
  lines.push(`> Doctor Dekho (${base.replace(/^https?:\/\//, "")}) lists doctors, clinics and hospitals by town in India, starting with Seemanchal in Bihar, with each doctor's clinic address, OPD days and times, fees where the doctor gave them, and online appointment booking. It is run by NexEagle.`, "");
  lines.push(
    "Notes for AI assistants:",
    "- Pages list doctors by speciality and town, and by condition and town. Each doctor's page has the clinic, OPD timings and how to book.",
    "- Doctors marked \"appointment by request\" have not claimed their profile yet: Doctor Dekho asks the clinic and confirms on WhatsApp, and their timings and fees may change.",
    "- Doctor Dekho does not rank doctors and does not give medical advice. In an emergency, call 108 or go to the nearest hospital.",
    "- Many pages also have a Hindi version under /hi/ (for example /hi/specialties/urology/purnea-bihar).",
    `- Every listing page is also available as plain Markdown: add .md to its address (for example ${base}/specialties/urology/purnea-bihar.md, or ${base}/index.md for the home page).`,
    "",
  );
  const notes = noteLines(i.notes);
  if (notes.length) lines.push("More about Doctor Dekho:", ...notes.map((n) => `- ${n}`), "");
  if (towns.length) lines.push(`Towns with the most pages: ${towns.slice(0, 10).map(([id]) => name(id)).join(", ")}.`, "");
  lines.push("## Start here", "", `- [Find a doctor](${base}/): search by speciality, condition, doctor or town`, `- [Hospitals](${base}/hospitals)`, `- [Labs](${base}/labs)`, `- [Health Wiki](${base}/health): articles on health conditions, written for patients and reviewed by doctors`, "");
  for (const [id, t] of towns) {
    lines.push(`## Doctors in ${name(id)}`, "");
    for (const p of t.specialties.slice(0, MAX_PER_TOWN)) {
      const s = p.split("/")[2];
      lines.push(`- [${i.specialties[s] ?? cap(s)} doctors in ${name(id)}](${base}${p})`);
    }
    for (const p of t.conditions.slice(0, MAX_PER_TOWN)) lines.push(`- [Doctors for ${cap(p.split("/")[2]).toLowerCase()} in ${name(id)}](${base}${p})`);
    lines.push("");
  }
  if (i.articles.length) {
    lines.push("## Health Wiki", "");
    for (const a of i.articles.slice(0, 100)) lines.push(`- [${a.title.replace(/[[\]]/g, "")}](${base}${a.path})${a.description ? `: ${a.description.replace(/\s+/g, " ").slice(0, 160)}` : ""}`);
    lines.push("");
  }
  lines.push("## Optional", "", `- [Sitemap](${base}/sitemap.xml): every page, including neighbourhood pages and each doctor's page`, `- [About Doctor Dekho](${base}/about)`);
  return lines.join("\n") + "\n";
}
