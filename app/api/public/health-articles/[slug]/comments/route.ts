import { NextRequest, NextResponse } from "next/server";
import { easyhmsFetch } from "@/lib/api/server";
import { ARTICLE_SLUG_PATTERN } from "@/lib/health-wiki/types";
import { PreviewError, addReaderComment, listReaderComments } from "@/lib/health-wiki/readerCommentsPreview";
import { visitorOf, withVisitor } from "@/lib/health-wiki/visitor";

export const dynamic = "force-dynamic";

// GET  /api/public/health-articles/{slug}/comments -> {EASYHMS}/public/health-articles/{slug}/comments   { open, comments }
// POST /api/public/health-articles/{slug}/comments { name, body }                                        { message, comment }
// Anyone comments with a name. The backend limits how often one reader posts; "reader" is the same anonymous random id in an
// HttpOnly cookie that "Helpful" uses (never an IP address or anything that identifies a person).

const notFound = () => NextResponse.json({ message: "Not found." }, { status: 404 });

export async function GET(_req: NextRequest, { params }: { params: { slug: string } }) {
  if (!ARTICLE_SLUG_PATTERN.test(params.slug)) return notFound();
  const r = await easyhmsFetch<Record<string, unknown>>(`/public/health-articles/${params.slug}/comments`);
  if (r.notConfigured) return NextResponse.json(listReaderComments(params.slug));
  return NextResponse.json(r.data ?? { open: false, comments: [] }, { status: r.status === 0 ? 502 : r.status });
}

export async function POST(req: NextRequest, { params }: { params: { slug: string } }) {
  if (!ARTICLE_SLUG_PATTERN.test(params.slug)) return notFound();
  let body: { name?: unknown; body?: unknown } = {};
  try { body = await req.json(); } catch { /* handled by the checks below */ }
  const name = typeof body.name === "string" ? body.name.slice(0, 200) : "";
  const text = typeof body.body === "string" ? body.body.slice(0, 4000) : "";
  const visitor = visitorOf(req);

  const r = await easyhmsFetch<Record<string, unknown>>(`/public/health-articles/${params.slug}/comments`, { method: "POST", body: JSON.stringify({ visitorKey: visitor.key, name, body: text }) });
  if (r.notConfigured) {
    try {
      return withVisitor(NextResponse.json(addReaderComment(params.slug, visitor.key, name, text)), visitor);
    } catch (e) {
      if (e instanceof PreviewError) return NextResponse.json({ message: e.message }, { status: e.status });
      throw e;
    }
  }
  return withVisitor(NextResponse.json(r.data ?? { message: "Could not reach the server. Please try again." }, { status: r.status === 0 ? 502 : r.status }), visitor);
}
