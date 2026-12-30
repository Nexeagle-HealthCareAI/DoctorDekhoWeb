import { NextRequest, NextResponse } from "next/server";
import { lookupCitation } from "@/lib/contributor/cite";
import { CONTRIBUTOR_SESSION_COOKIE } from "@/lib/contributor/session";
import { SITE_URL } from "@/lib/site";

// "Cite a source" on the writing page: turns a DOI, a PubMed number or a web address into one reference line.
// Only for a signed-in contributor (the session cookie must be there), so this is not an open door to Crossref and PubMed.
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!req.cookies.get(CONTRIBUTOR_SESSION_COOKIE)?.value) return NextResponse.json({ message: "Please sign in again." }, { status: 401 });
  const q = (req.nextUrl.searchParams.get("q") ?? "").slice(0, 500);
  const citation = await lookupCitation(q, fetch, SITE_URL);
  if (!citation) return NextResponse.json({ message: "Paste a DOI, a PubMed number or a web address." }, { status: 400 });
  return NextResponse.json(citation, { headers: { "Cache-Control": "no-store" } });
}
