"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LogOut } from "lucide-react";
import BrandMark from "@/components/patient/BrandMark";
import { contributorApi } from "@/lib/contributor/client";
import type { ContributorMe } from "@/lib/contributor/types";
import { usePatientAuth } from "@/hooks/usePatientAuth";
import AccountMenu from "@/components/patient/AccountMenu";

export default function ContributorHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const [me, setMe] = useState<ContributorMe | null>(null);
  const { isLoggedIn } = usePatientAuth();

  useEffect(() => {
    let alive = true;
    contributorApi.me().then((m) => alive && setMe(m)).catch(() => alive && setMe(null));
    return () => { alive = false; };
    // Re-check when the route changes (after signing in or out).
  }, [pathname]);

  const signOut = async () => {
    await contributorApi.logout().catch(() => undefined);
    setMe(null);
    router.replace("/contribute/login");
  };

  return (
    <header className="bg-white border-b border-dd-line">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* The logo goes to the Doctor Dekho home page, like on every other page; the words next to it are the way back to this area. */}
        <div className="flex items-center gap-3 shrink-0">
          <Link href="/" className="flex items-center" aria-label="Doctor Dekho home">
            <BrandMark />
          </Link>
          <Link href={me ? "/contribute" : "/health"} className="hidden md:inline text-xs font-bold text-dd-dim hover:text-dd-teal border-l border-dd-line pl-3" aria-label="Health Wiki contributors home">
            Health Wiki contributors
          </Link>
        </div>
        {/* Signed in on Doctor Dekho: the same account menu as everywhere (Sign out is there). Joined only through the Health Wiki: its own sign out. */}
        {isLoggedIn ? <AccountMenu /> : me && (
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-sm font-semibold text-dd-text truncate max-w-[10rem]">{me.fullName || "Your profile"}</span>
            <button type="button" onClick={signOut} aria-label="Sign out" className="inline-flex items-center gap-1.5 text-sm font-semibold text-dd-dim hover:text-dd-teal rounded-lg px-2 py-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-dd-teal">
              <LogOut className="w-4 h-4" aria-hidden="true" /> <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
