"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { Languages } from "lucide-react";
import { useTranslation } from "@/lib/i18n/I18nContext";

// An article that also has a Hindi version. Both are on the page; the reader switches between them without leaving the address.
// The choice is remembered, and someone who uses the site in Hindi gets the Hindi version first.

type Lang = "en" | "hi";
const KEY = "hw-article-lang";
const Ctx = createContext<Lang>("en");

export function ArticleLanguages({ hindi, children }: { hindi: boolean; children: React.ReactNode }) {
  const { locale } = useTranslation();
  const [lang, setLang] = useState<Lang>("en");
  const [chosen, setChosen] = useState(false);

  // After the page has loaded (the server always sends English first): what this reader picked before, else the site's language.
  useEffect(() => {
    if (!hindi || chosen) return;
    let saved: string | null = null;
    try { saved = localStorage.getItem(KEY); } catch { /* no memory of a choice */ }
    setLang(saved === "hi" || saved === "en" ? saved : locale === "hi" ? "hi" : "en");
  }, [hindi, locale, chosen]);

  const choose = (next: Lang) => {
    setLang(next);
    setChosen(true);
    try { localStorage.setItem(KEY, next); } catch { /* the choice is simply not remembered */ }
  };

  if (!hindi) return <Ctx.Provider value="en">{children}</Ctx.Provider>;
  return (
    <Ctx.Provider value={lang}>
      <div role="group" aria-label="Language of this article" className="mb-5 inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
        <Languages className="w-4 h-4 text-slate-500 mx-2" aria-hidden="true" />
        {([["en", "English", "en"], ["hi", "हिन्दी", "hi"]] as const).map(([value, label, code]) => (
          <button key={value} type="button" lang={code} aria-pressed={lang === value} onClick={() => choose(value)}
            className={`min-h-[40px] px-4 rounded-lg text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-teal ${lang === value ? "bg-white text-brand-teal-ink shadow-sm border border-slate-200" : "text-slate-600 hover:text-slate-900"}`}>
            {label}
          </button>
        ))}
      </div>
      {children}
    </Ctx.Provider>
  );
}

/** Shows its children only while the article is being read in this language. The other language stays in the page, hidden. */
export function InLanguage({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  const current = useContext(Ctx);
  return <div lang={lang === "hi" ? "hi-IN" : "en-IN"} hidden={current !== lang}>{children}</div>;
}
