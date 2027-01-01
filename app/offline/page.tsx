"use client";

import Link from "next/link";

// Served by the service worker (see app/sw.ts's `fallbacks` config) when a page
// navigation fails with nothing cached to fall back to yet — e.g. the very first
// visit on a dead connection. Deliberately has zero data dependency (no React
// Query, no fetch) so it always renders instantly regardless of network state.
export default function OfflinePage() {
  return (
    <main className="min-h-screen bg-dd-ground px-4 py-10 text-base text-dd-ink">
      <div className="mx-auto max-w-[460px]">
        {/* Vita sleeps while there is no connection. A plain <img>: this page is served with no network, and the picture is simply left out when it is not cached. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/vita/sleeping.png" alt="" width={112} height={112} className="h-28 w-28 object-contain" onError={(e) => { e.currentTarget.style.display = "none"; }} />
        <h1 className="mt-4 font-display text-[26px] font-bold leading-tight tracking-[-0.02em]">You&apos;re offline</h1>
        <p className="mt-2 text-dd-text">Check your connection and try again. Pages you have already opened still work.</p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <button type="button" onClick={() => window.location.reload()} className="h-[52px] rounded-xl bg-dd-teal px-5 font-semibold text-white">Try again</button>
          <Link href="/" className="flex h-[52px] items-center rounded-xl border-[1.5px] border-dd-teal bg-white px-5 font-semibold text-dd-deep">Go to home</Link>
        </div>
      </div>
    </main>
  );
}
