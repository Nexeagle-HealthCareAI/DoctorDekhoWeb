import type { Metadata } from "next";
import Link from "next/link";
import { CONTRIBUTOR_ENABLED } from "@/lib/contributor/session";
import { Suspense } from "react";
import ContributorHeader from "@/components/contributor/ContributorHeader";
import ContributorShell from "@/components/contributor/ContributorShell";

// These pages hold personal details and unpublished drafts: never index them.
export const metadata: Metadata = {
  title: "Health Wiki contributors",
  robots: { index: false, follow: false },
};

export default function ContributeLayout({ children }: { children: React.ReactNode }) {
  if (!CONTRIBUTOR_ENABLED) {
    return (
      <main className="min-h-screen bg-dd-ground flex items-center justify-center px-4">
        <div className="max-w-md text-center bg-white rounded-[14px] border border-dd-line p-8">
          <h1 className="font-display text-2xl font-bold text-dd-ink mb-2">Coming soon</h1>
          <p className="text-dd-text mb-6">The Health Wiki contributor area is not open yet.</p>
          <Link href="/health" className="font-bold text-dd-teal hover:underline">Read the Health Wiki</Link>
        </div>
      </main>
    );
  }
  return (
    <div className="min-h-screen bg-dd-ground flex flex-col font-sans text-dd-ink">
      <ContributorHeader />
      <Suspense fallback={null}><ContributorShell>{children}</ContributorShell></Suspense>
    </div>
  );
}
