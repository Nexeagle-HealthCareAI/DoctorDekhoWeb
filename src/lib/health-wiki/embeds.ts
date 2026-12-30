// What an article's text may carry beyond plain words: a YouTube video and numbered citation marks.

/** The id of the video a YouTube address points at, or null when it is not one. Only youtube.com and youtu.be are accepted. */
export function youtubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.trim());
    if (u.protocol !== "https:") return null;
    const host = u.hostname.toLowerCase().replace(/^(www|m)\./, "");
    let id: string | null = null;
    if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      const parts = u.pathname.split("/").filter(Boolean);
      if (u.pathname === "/watch") id = u.searchParams.get("v");
      else if (parts.length === 2 && (parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live")) id = parts[1];
    }
    return id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** The address a video is played from. youtube-nocookie.com sets no cookies until the reader presses play. */
export const youtubeEmbedUrl = (id: string) => `https://www.youtube-nocookie.com/embed/${id}`;

export type TextPart = { text: string } | { cite: number };

/**
 * Splits text at citation marks such as [2]. A mark counts only when the article has that many references, so "[2024]" or a
 * stray "[7]" stays as the writer typed it.
 */
export function splitCitations(text: string, referenceCount: number): TextPart[] {
  if (referenceCount <= 0 || !text.includes("[")) return [{ text }];
  const out: TextPart[] = [];
  let last = 0;
  for (const m of Array.from(text.matchAll(/\[(\d{1,3})\]/g))) {
    const n = Number(m[1]);
    if (n < 1 || n > referenceCount) continue;
    const at = m.index ?? 0;
    if (at > last) out.push({ text: text.slice(last, at) });
    out.push({ cite: n });
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out.length ? out : [{ text }];
}
