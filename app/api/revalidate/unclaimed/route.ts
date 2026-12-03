import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { timingSafeEqual } from "crypto";
import { UNCLAIMED_TAG } from "@/lib/api/unclaimed";

export const dynamic = "force-dynamic";

// POST /api/revalidate/unclaimed — 1HMSAPI calls this when an unclaimed doctor is published, changed, delisted or claimed, so the pages
// show it within seconds instead of at the next hourly refresh. Needs X-Revalidate-Secret = REVALIDATE_SECRET (both sides' settings).
export async function POST(req: NextRequest) {
  const expected = process.env.REVALIDATE_SECRET ?? "";
  const given = req.headers.get("x-revalidate-secret") ?? "";
  const ok = expected.length >= 16 && given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!ok) return NextResponse.json({ message: "Not allowed." }, { status: 401 });
  revalidateTag(UNCLAIMED_TAG);
  return NextResponse.json({ revalidated: true });
}
