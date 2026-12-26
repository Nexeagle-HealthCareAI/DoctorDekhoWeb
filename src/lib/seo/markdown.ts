// Plain Markdown copies of Doctor Dekho's pages for AI assistants and other readers (/<page>.md): the page's main
// content without menus, scripts or buttons. Made on request from the page's own HTML, so a copy always says what the
// page says, and cached for an hour. Not a second page for Google: served with noindex and a canonical link to the page.

/** Pages that have a Markdown copy: the public listings and articles, never accounts, admin or booking steps. */
const PUBLIC = /^\/(?:$|about$|specialties(?:\/|$)|conditions(?:\/|$)|doctors(?:\/|$)|hospitals(?:\/|$)|labs(?:\/|$)|health(?:\/|$)|hi(?:\/|$))/;

/** The page a .md address is a copy of, or null when it has none ("/index.md" is the home page). */
export function pageFor(mdPath: string): string | null {
  let p = mdPath.trim();
  if (!p.startsWith("/")) p = `/${p}`;
  if (!p.endsWith(".md") || p.includes("..") || p.includes("//") || /[^a-z0-9/._-]/i.test(p)) return null;
  p = p.slice(0, -3);
  if (p === "/index") p = "/";
  p = p.toLowerCase();
  return PUBLIC.test(p) ? p : null;
}

const decode = (s: string) =>
  s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)));

/** The main content of a page as Markdown: headings, paragraphs, lists, questions, links and tables as rows. */
export function htmlToMarkdown(html: string, base: string): { title: string; markdown: string } {
  const title = decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").replace(/\s+/g, " ").trim());
  let h = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? html;
  h = h.replace(/<(script|style|noscript|svg|template|form|button|iframe|nav|footer)\b[\s\S]*?<\/\1\s*>/gi, " ");
  h = h.replace(/<!--[\s\S]*?-->/g, " ");
  const abs = (href: string) => (href.startsWith("/") && !href.startsWith("//") ? base.replace(/\/+$/, "") + href : href);
  h = h.replace(/<a\b[^>]*href="([^"#][^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href: string, text: string) => {
    const t = text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    return t && /^(https?:)?\//.test(href) ? `[${t}](${abs(decode(href))})` : t;
  });
  h = h.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_, n: string, t: string) => `\n\n${"#".repeat(Math.min(Number(n), 4))} ${t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}\n\n`);
  h = h.replace(/<li\b[^>]*>/gi, "\n- ").replace(/<\/li>/gi, "");
  h = h.replace(/<dt\b[^>]*>([\s\S]*?)<\/dt>/gi, (_, t: string) => `\n\n**${t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}**\n`);
  h = h.replace(/<tr\b[^>]*>/gi, "\n").replace(/<\/t[dh]>/gi, " | ");
  h = h.replace(/<(p|div|section|article|dd|ul|ol|dl|table|br|header)\b[^>]*\/?>/gi, "\n").replace(/<\/(p|div|section|article|dd|ul|ol|dl|table|header)>/gi, "\n");
  h = decode(h.replace(/<[^>]+>/g, " "));
  const lines = h.split("\n").map((l) => l.replace(/[ \t]+/g, " ").trim().replace(/\s*\|\s*$/, ""));
  const out: string[] = [];
  for (const l of lines) {
    if (!l || l === "-") { if (out.length && out[out.length - 1] !== "") out.push(""); continue; }
    out.push(l);
  }
  return { title, markdown: out.join("\n").replace(/\n{3,}/g, "\n\n").trim() };
}
