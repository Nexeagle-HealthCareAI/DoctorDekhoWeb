"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import AnalyticsTracker from "@/components/AnalyticsTracker";
import BrandMark from "@/components/patient/BrandMark";

export default function NotFound() {
  const pathname = usePathname();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      pathname
    );
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col bg-dd-ground font-sans text-base text-dd-ink">
      <AnalyticsTracker title="Page Not Found - NexEagle" />
      <div className="border-b border-dd-line bg-white">
        <div className="mx-auto flex min-h-[60px] w-full max-w-[1160px] items-center px-4 md:px-10">
          <Link href="/" aria-label="Doctor Dekho by NexEagle"><BrandMark /></Link>
        </div>
      </div>
      <main className="mx-auto w-full max-w-[1160px] px-4 py-10 md:px-10">
        <h1 className="font-display text-[30px] font-bold leading-tight tracking-[-0.02em] text-dd-ink md:text-[42px]">This page is not here</h1>
        <p className="mt-2.5 max-w-[34em] text-lg text-dd-text">The address may have changed. You can still find a doctor by name, problem or town.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/" className="flex h-12 items-center rounded-xl bg-dd-teal px-5 font-semibold text-white">Find a doctor</Link>
          <Link href="/hospitals" className="flex h-12 items-center rounded-xl border-[1.5px] border-dd-teal bg-white px-5 font-semibold text-dd-deep">See hospitals</Link>
        </div>
      </main>
    </div>
  );
}
