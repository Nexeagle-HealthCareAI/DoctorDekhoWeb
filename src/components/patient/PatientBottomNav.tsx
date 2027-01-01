"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { cn } from "@/lib/utils";

/** Home, My visits and Family along the bottom of a phone. The quick profile puts the booking times there instead, and a doctor's own page has no menu. */
export default function PatientBottomNav() {
  const pathname = usePathname() ?? "";
  const { t } = useTranslation();
  if (/^(\/hi)?\/doctors\/[^/]+(\/(book|poster))?$/.test(pathname)) return null;

  const tabs = [
    { label: t("nav.home"), href: "/", on: pathname === "/" || pathname === "/hi" },
    { label: t("nav.myVisits"), href: "/appointments", on: pathname.startsWith("/appointments") },
    { label: t("nav.family"), href: "/profile/family", on: pathname.startsWith("/profile") },
  ];
  return (
    <>
      <div className="h-[60px] md:hidden" aria-hidden="true" />
      <nav aria-label={t("nav.main")} className="fixed inset-x-0 bottom-0 z-50 grid h-[calc(60px+env(safe-area-inset-bottom))] grid-cols-3 border-t border-dd-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        {tabs.map((tab) => (
          <Link key={tab.href} href={tab.href} aria-current={tab.on ? "page" : undefined} className={cn("flex items-center justify-center text-[13px]", tab.on ? "font-bold text-dd-teal" : "font-semibold text-dd-dim")}>
            {tab.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
