import { NextRequest, NextResponse } from "next/server";
import { easyhmsFetch } from "@/lib/api/server";
import { ARTICLE_SLUG_PATTERN } from "@/lib/health-wiki/types";
import { PreviewError, reportReaderComment } from "@/lib/health-wiki/readerCommentsPreview";
import { visitorOf, withVisitor } from "@/lib/health-wiki/visitor";

export const dynamic = "force-dynamic";

// POST /api/public/health-articles/{slug}/comments/{id}/report -> {EASYHMS}/public/health-articles/{slug}/comments/{id}/report
// A reader reports a comment. It counts once per reader and puts the comment in front of the article's people; it removes nothing.

export async function POST(req: NextRequest, { params }: { params: { slug: string; id: string } }) {
  if (!ARTICLE_SLUG_PATTERN.test(params.slug) || !/^[0-9a-z-]{1,40}$/i.test(params.id)) return NextResponse.json({ message: "Not found." }, { status: 404 });
  const visitor = visitorOf(req);
  const r = await easyhmsFetch<Record<string, unknown>>(`/public/health-articles/${params.slug}/comments/${params.id}/report`, { method: "POST", body: JSON.stringify({ visitorKey: visitor.key }) });
  if (r.notConfigured) {
    try {
      return withVisitor(NextResponse.json(reportReaderComment(params.slug, params.id, visitor.key)), visitor);
    } catch (e) {
      if (e instanceof PreviewError) return NextResponse.json({ message: e.message }, { status: e.status });
      throw e;
    }
  }
  return withVisitor(NextResponse.json(r.data ?? { message: "Could not reach the server. Please try again." }, { status: r.status === 0 ? 502 : r.status }), visitor);
}
