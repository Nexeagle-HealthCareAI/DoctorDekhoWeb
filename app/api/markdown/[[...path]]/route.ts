import { NextResponse } from "next/server";
import { htmlToMarkdown, pageFor } from "@/lib/seo/markdown";
import { SITE_URL } from "@/lib/site";

// GET /<page>.md (rewritten here by next.config): the page's main content as plain Markdown, for AI assistants and other
// readers. Made from the page's own HTML, so it always says what the page says. Not for Google: noindex, canonical to the page.
export const revalidate = 3600;

const ORIGIN = (process.env.INTERNAL_ORIGIN || `http://127.0.0.1:${process.env.PORT || 3000}`).replace(/\/+$/, "");

export async function GET(_req: Request, { params }: { params: { path?: string[] } }) {
  const page = pageFor(`/${(params.path ?? ["index.md"]).join("/")}`);
  if (!page) return new NextResponse("No Markdown copy for this address.\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  try {
    const res = await fetch(`${ORIGIN}${page}`, { headers: { Accept: "text/html", "X-Markdown-Copy": "1" }, next: { revalidate: 3600 }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) return new NextResponse("Not found.\n", { status: res.status === 404 ? 404 : 502, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    const { title, markdown } = htmlToMarkdown(await res.text(), SITE_URL);
    const url = `${SITE_URL}${page === "/" ? "" : page}`;
    const body = `# ${title || "Doctor Dekho"}\n\nSource: ${url}\n\n${markdown}\n`;
    return new NextResponse(body, {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
        "X-Robots-Tag": "noindex",
        Link: `<${url}>; rel="canonical"`,
      },
    });
  } catch {
    return new NextResponse("The page could not be read just now.\n", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "60" } });
  }
}
