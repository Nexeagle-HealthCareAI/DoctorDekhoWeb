"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Search, X } from "lucide-react";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { openVita } from "@/lib/vita/open";
import { cn } from "@/lib/utils";
import { PROBLEMS } from "./problems";
import Sheet from "./Sheet";

// en-IN handles Indian English and Hinglish; hi-IN and bn-IN hear real Hindi and Bengali sentences better.
const SPEECH_LANG: Record<string, string> = { en: "en-IN", hi: "hi-IN", bn: "bn-IN", hinglish: "en-IN" };

interface PatientHeroProps {
  /** The page's own heading, e.g. "General Physicians in Kishanganj, Bihar". The home page leaves it out. */
  pageHeading?: string;
  /** False where the page has a heading of its own (a doctor's page). */
  main?: boolean;
  query: string;
  onQueryChange: (q: string) => void;
  /** Enter, or the end of a spoken sentence. */
  onSearch: (q: string) => void;
  specialtyId: string;
  onSpecialtyChange: (id: string) => void;
}

/** "Kya takleef hai?": say it, type it or press it. */
export default function PatientHero({ pageHeading, main = true, query, onQueryChange, onSearch, specialtyId, onSpecialtyChange }: PatientHeroProps) {
  const { t, locale } = useTranslation();
  const Heading = main ? "h1" : "p";
  const [canListen, setCanListen] = useState(false);
  const [heard, setHeard] = useState<string | null>(null);
  const listening = useRef<{ abort: () => void } | null>(null);

  useEffect(() => {
    setCanListen("SpeechRecognition" in window || "webkitSpeechRecognition" in window);
    return () => listening.current?.abort();
  }, []);

  function listen() {
    const w = window as any;
    const speech = new (w.SpeechRecognition || w.webkitSpeechRecognition)();
    speech.lang = SPEECH_LANG[locale] ?? "en-IN";
    speech.interimResults = true;
    listening.current = speech;
    setHeard("");
    speech.onresult = (event: any) => {
      const results: any[] = Array.from(event.results);
      const text = results.map((r) => r[0].transcript).join("");
      setHeard(text);
      if (results.some((r) => r.isFinal)) {
        setHeard(null);
        onQueryChange(text);
        onSearch(text);
      }
    };
    speech.onerror = () => setHeard(null);
    speech.onend = () => setHeard(null);
    speech.start();
  }

  function stopListening() {
    listening.current?.abort();
    setHeard(null);
  }

  return (
    <section aria-label={t("hero.problems")} className="flex flex-col gap-3.5 border-b border-dd-line bg-white px-4 pb-4 pt-3.5 md:px-6 min-[1200px]:border-0 min-[1200px]:bg-transparent min-[1200px]:p-0">
      <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between min-[1200px]:flex-col min-[1200px]:items-stretch">
        <div>
          <Heading className={cn("font-display font-bold leading-[1.2] tracking-[-0.02em] text-dd-ink", pageHeading ? "text-2xl" : "text-[26px] md:text-[28px]")}>
            {pageHeading ?? t("hero.heading")}
            {main && !pageHeading && <span className="sr-only">{locale === "hi" ? " – अपने पास के डॉक्टर खोजें और अपॉइंटमेंट बुक करें" : " Find and book doctors near you on Doctor Dekho"}</span>}
          </Heading>
          <p className="mt-0.5 text-dd-dim">{t("hero.subheading")}</p>
        </div>
        <form role="search" onSubmit={(e) => { e.preventDefault(); onSearch(query); }} className="flex h-[52px] items-center rounded-xl border-[1.5px] border-dd-edge bg-white pl-3.5 focus-within:ring-2 focus-within:ring-dd-teal md:w-[400px] md:shrink-0 min-[1200px]:w-auto">
          <Search className="h-5 w-5 shrink-0 text-dd-dim" aria-hidden="true" />
          <input id="doctor-search" type="search" enterKeyHint="search" autoComplete="off" value={query} onChange={(e) => onQueryChange(e.target.value)}
            aria-label={t("hero.searchLabel")} placeholder={t("hero.searchPlaceholder")}
            className="h-12 min-w-0 flex-1 bg-transparent px-2.5 text-base text-dd-ink placeholder:text-dd-dim focus:outline-none [&::-webkit-search-cancel-button]:hidden" />
          {query && (
            <button type="button" onClick={() => onQueryChange("")} aria-label={t("hero.clear")} className="flex h-12 w-11 shrink-0 items-center justify-center text-dd-dim"><X className="h-5 w-5" aria-hidden="true" /></button>
          )}
          {canListen && (
            <button type="button" onClick={listen} aria-label={t("hero.voiceSearchTitle")} className="flex h-12 w-[50px] shrink-0 items-center justify-center border-l border-dd-line text-dd-teal"><Mic className="h-[22px] w-[22px]" aria-hidden="true" /></button>
          )}
        </form>
      </div>

      <div className="grid grid-cols-4 gap-2 md:grid-cols-8 min-[1200px]:grid-cols-2">
        {PROBLEMS.map((p) => {
          const on = specialtyId === p.id;
          return (
            <button key={p.id} type="button" aria-pressed={on} onClick={() => onSpecialtyChange(on ? "" : p.id)}
              className={cn("flex h-[86px] flex-col items-center justify-center gap-0.5 rounded-xl border px-0.5 py-2 min-[1200px]:h-[62px] min-[1200px]:flex-row min-[1200px]:justify-start min-[1200px]:gap-2.5 min-[1200px]:px-2.5 min-[1200px]:text-left", on ? "border-dd-teal bg-dd-teal text-white" : "border-dd-line bg-white text-dd-ink hover:border-dd-teal")}>
              <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={on ? "#fff" : "#15796f"} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={p.path} /></svg>
              <span className="text-inherit">
                <span className="block text-[13px] font-semibold leading-tight text-inherit min-[1200px]:text-sm min-[1200px]:leading-tight">{t(p.labelKey)}</span>
                {(locale === "en" || locale === "hinglish") && <span lang="hi" className={cn("block text-xs leading-[1.3] min-[1200px]:text-[13px]", on ? "text-white" : "text-dd-dim")}>{p.hindi}</span>}
              </span>
            </button>
          );
        })}
      </div>

      <button type="button" onClick={openVita} data-vita-peek="home" className="-my-1.5 min-h-[44px] text-left text-sm text-dd-ink min-[1200px]:text-[15px]">
        {t("hero.notSure")} <span className="font-semibold text-dd-teal underline underline-offset-[3px]">{t("vita.askCta")}</span>
      </button>

      {heard !== null && (
        <Sheet title={t("speak.title")} sub={t("speak.sub")} onClose={stopListening}>
          <p aria-live="polite" className="min-h-[72px] rounded-xl bg-dd-ground p-4 text-lg font-semibold">{heard}</p>
        </Sheet>
      )}
    </section>
  );
}
