"use client";

import { WifiOff, Wifi, Zap } from "lucide-react";
import { useNetworkStatus } from "@/lib/hooks/useNetworkStatus";

// Site-wide "you're offline" / "slow connection" indicator — mounted once in
// app/layout.tsx. Renders nothing in the common case (online, decent connection);
// only takes up space when there's actually something to tell the patient, so it
// never costs layout shift on a normal visit. Pairs with the service worker
// (app/sw.ts): when this shows "offline", any doctor list/availability on screen is
// coming from cache, not a live fetch — this is what makes that visible instead of
// silently stale.
export default function ConnectionStatusBanner() {
  const { type, saveData } = useNetworkStatus();

  // Said only when it changes something for the patient. 3G is ordinary in our towns and the site works on it, so it gets no bar.
  if (type === "unknown" || ((type === "4g" || type === "3g") && !saveData)) return null;

  const isOffline = type === "offline";
  const isSlow = type === "2g" || type === "slow-2g";

  let bannerColor = "bg-dd-text";
  if (isOffline) bannerColor = "bg-dd-text";
  if (saveData) bannerColor = "bg-dd-teal"; // Less urgent, just informative

  return (
    <div
      role="status"
      className={`flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white ${bannerColor}`}
    >
      {isOffline ? (
        <WifiOff className="w-3.5 h-3.5 shrink-0" />
      ) : saveData ? (
        <Zap className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <Wifi className="w-3.5 h-3.5 shrink-0" />
      )}
      
      <span>
        {isOffline
          ? "You're offline — showing saved results"
          : saveData 
          ? `Data Saver Active (${type.toUpperCase()}) — optimizing images`
          : `Slow connection detected (${type.toUpperCase()}) — showing saved results while we catch up`}
      </span>
    </div>
  );
}
