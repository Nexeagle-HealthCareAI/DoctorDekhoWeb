"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Languages } from "lucide-react";
import { contributorApi } from "@/lib/contributor/client";
import type { HindiReviewItem } from "@/lib/contributor/types";
import { card } from "./ui";

/** For a reviewing doctor: Hindi versions of articles they reviewed that now wait for their check. Shows nothing when there are none. */
export default function HindiReviews() {
  const [items, setItems] = useState<HindiReviewItem[]>([]);
  useEffect(() => {
    let alive = true;
    // An extra on the page: if it cannot be loaded, the page is still complete without it.
    Promise.resolve().then(() => contributorApi.hindiReviews()).then((r) => { if (alive && Array.isArray(r)) setItems(r); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  if (items.length === 0) return null;
  return (
    <section className={`${card} p-5 border-amber-300`} aria-labelledby="hindi-reviews-h">
      <h2 id="hindi-reviews-h" className="font-display font-extrabold text-slate-900 flex items-center gap-2"><Languages className="w-5 h-5 text-amber-600" aria-hidden="true" /> Hindi versions waiting for your review ({items.length})</h2>
      <ul className="list-none p-0 mt-3 space-y-2">
        {items.map((i) => (
          <li key={i.slug} className="flex flex-wrap items-center justify-between gap-3">
            <span className="min-w-0"><span className="block font-semibold text-slate-900">{i.title}</span><span className="block text-sm text-slate-600" lang="hi-IN">{i.hindiTitle}</span></span>
            <Link href={`/contribute/hindi/${i.slug}`} className="px-4 py-2 rounded-xl bg-brand-teal text-white text-sm font-bold hover:opacity-90">Review</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
