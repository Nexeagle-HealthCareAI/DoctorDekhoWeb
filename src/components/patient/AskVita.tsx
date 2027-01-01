"use client";

import { useTranslation } from "@/lib/i18n/I18nContext";
import { openVita } from "@/lib/vita/open";

/** The way to Vita on every patient page: a line of text, never a button floating over the page. A page that has it hides the floating eagle (see ChatWidget). */
export default function AskVita({ className = "" }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <button type="button" onClick={openVita} data-vita-peek="home" className={`min-h-[44px] text-left text-sm text-dd-ink ${className}`}>
      {t("hero.notSure")} <span className="font-semibold text-dd-teal underline underline-offset-[3px]">{t("vita.askCta")}</span>
    </button>
  );
}
