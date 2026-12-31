"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslation } from "@/lib/i18n/I18nContext";
import type { Locale } from "@/lib/i18n/types";
import { LOCALES } from "@/lib/i18n/types";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// Persistent language switcher — lives in PatientTopBar's top-right corner. Shows
// each option in its OWN script (हिंदी / বাংলা / English / Hinglish) rather than
// English labels describing them, since someone who can't read Devanagari or
// Bangla still needs to recognize their own language by sight, not by reading
// an English word about it. Switching is instant — just swaps which dictionary
// t() reads from, no page reload/navigation (see I18nContext.tsx). Where the page has its own Hindi address (the
// hreflang links in the page head), choosing Hindi opens it, and leaving Hindi opens the English address.

/** The address of this page in a language, from the page's own hreflang links; null when there is none. */
function alternateFor(lang: "hi-IN" | "en-IN"): string | null {
  if (typeof document === "undefined") return null;
  const href = document.querySelector<HTMLLinkElement>(`link[rel="alternate"][hreflang="${lang}"]`)?.getAttribute("href");
  if (!href) return null;
  try { return new URL(href, window.location.href).pathname; } catch { return null; }
}

export default function LanguageToggle() {
  const { locale, setLocale, t } = useTranslation();
  const router = useRouter();

  const choose = (code: Locale) => {
    setLocale(code);
    const target = alternateFor(code === "hi" ? "hi-IN" : "en-IN");
    const here = window.location.pathname;
    const onHindi = here === "/hi" || here.startsWith("/hi/");
    if (code === "hi" && !onHindi && target) router.push(target);
    else if (code !== "hi" && onHindi) router.push(target ?? (here.slice(3) || "/"));
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {/* Shows the language you would change to: हिन्दी, or English once the page is in another language. */}
        <button aria-label={t("language.choose")} className="h-11 px-2 text-sm font-semibold text-dd-ink hover:text-dd-teal md:text-[15px]">
          {locale === "en" ? <span lang="hi">हिन्दी</span> : "English"}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-48 p-1.5 rounded-xl border-dd-line shadow-lg z-[100]">
        <p className="px-3 pb-2 pt-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wide">
          {t("language.choose")}
        </p>
        {LOCALES.map((l) => (
          <DropdownMenuItem
            key={l.code}
            onClick={() => choose(l.code)}
            className={cn(
              "w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm transition-all cursor-pointer",
              l.code === locale
                ? "text-brand-teal bg-teal-50/80 font-bold"
                : "text-slate-600 font-medium hover:bg-slate-50 focus:bg-slate-50"
            )}
          >
            <div className="flex flex-col items-start leading-tight">
              <span>{l.nativeLabel}</span>
              {l.code !== "en" && <span className="text-[10px] opacity-70 font-normal">{l.englishLabel}</span>}
            </div>
            {l.code === locale && <Check className="w-4 h-4 shrink-0" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
