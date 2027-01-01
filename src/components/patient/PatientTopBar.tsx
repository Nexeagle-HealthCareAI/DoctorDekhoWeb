"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { useTranslation } from "@/lib/i18n/I18nContext";
import AccountMenu from "./AccountMenu";
import BrandMark from "./BrandMark";
import LanguageToggle from "./LanguageToggle";
import LocationButton from "./LocationSheet";

interface PatientTopBarProps {
  /** Show a back arrow before the name on a phone. */
  showBackButton?: boolean;
  /** Use the wider page width (up to 1536 px), for pages that fill a large screen such as the Health Wiki. */
  wide?: boolean;
  /** Show where distances are measured from, on the pages that show distances. */
  location?: boolean;
  onLocationChange?: () => void;
}

const ITEM = "hidden h-11 items-center px-2 text-[15px] font-semibold text-dd-ink hover:text-dd-teal md:flex";

export default function PatientTopBar({ showBackButton = false, wide = false, location = false, onLocationChange }: PatientTopBarProps) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <header className="sticky top-0 z-50 w-full border-b border-dd-line bg-white">
      <div className={`${wide ? "max-w-screen-2xl" : "max-w-[1360px]"} mx-auto flex min-h-[60px] items-center justify-between gap-2 px-4 md:min-h-[65px] md:px-6 min-[1200px]:px-8`}>
        <div className="flex items-center">
          {showBackButton && (
            <button type="button" onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))} aria-label={t("results.back")} className="-ml-2.5 flex h-11 w-11 items-center justify-center text-dd-ink md:hidden">
              <ChevronLeft className="h-6 w-6" aria-hidden="true" />
            </button>
          )}
          <Link href="/" aria-label="Doctor Dekho by NexEagle"><BrandMark /></Link>
        </div>
        <div className="flex items-center md:gap-3">
          {location && <LocationButton onChange={onLocationChange} />}
          <Link href="/appointments" className={ITEM}>{t("nav.myVisits")}</Link>
          <Link href="/health" className={ITEM}>{t("topbar.healthWiki")}</Link>
          <LanguageToggle />
          {/* A phone has no room for back, logo, place, language and a name in one line; the account is under Family there. */}
          <div className={showBackButton && location ? "max-md:hidden" : "contents"}><AccountMenu /></div>
        </div>
      </div>
    </header>
  );
}
