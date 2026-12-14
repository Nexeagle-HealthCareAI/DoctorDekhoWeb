import { NextResponse } from "next/server";
import { getGoogleReviewLink } from "@/lib/cms/site";

// GET /api/google-review → { url } : the "write a review" link of Doctor Dekho's own Google Business Profile, from the CMS, or null.
// The visit page and the "I went" page offer it to every patient after a visit, whatever they thought of it.
export const revalidate = 3600;

export async function GET() {
  return NextResponse.json({ url: await getGoogleReviewLink() });
}
