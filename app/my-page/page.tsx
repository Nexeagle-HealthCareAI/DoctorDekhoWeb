import type { Metadata } from "next";
import MyPageClient from "./MyPageClient";
import { CONTRIBUTOR_ENABLED } from "@/lib/contributor/session";
import { getPublishedArticles } from "@/lib/health-wiki/server";

// A doctor's private view of their page, behind their WhatsApp sign-in: never for search engines.
export const metadata: Metadata = { title: "Your page", robots: { index: false, follow: false } };
export const revalidate = 300;

export default async function MyPage() {
  // Which directory doctor each Health Wiki person is, as the published articles say it.
  const known: Record<string, string> = {};
  for (const a of await getPublishedArticles().catch(() => [])) {
    for (const p of [a.author, a.reviewer, ...(a.coAuthors ?? [])]) if (p?.doctorId) known[p.id] = p.doctorId;
  }
  return <MyPageClient known={known} signInOpen={CONTRIBUTOR_ENABLED} />;
}
