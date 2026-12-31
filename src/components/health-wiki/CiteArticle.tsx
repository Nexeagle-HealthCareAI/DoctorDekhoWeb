"use client";

import { useState } from "react";
import { Check, Copy, Quote } from "lucide-react";

/** "Cite this article": a line ready to paste into a paper or post, and the same as BibTeX. Closed until asked for. */
export default function CiteArticle({ text, bibtex }: { text: string; bibtex: string }) {
  const [copied, setCopied] = useState<"text" | "bibtex" | null>(null);
  const copy = async (what: "text" | "bibtex") => {
    try {
      await navigator.clipboard.writeText(what === "text" ? text : bibtex);
      setCopied(what);
      setTimeout(() => setCopied(null), 2500);
    } catch {
      // No clipboard here (an old browser, or not allowed): the text is on the page to select by hand.
    }
  };
  const button = "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:border-brand-teal hover:text-brand-teal-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-teal";
  return (
    <details className="rounded-2xl border border-slate-200 bg-white">
      <summary className="flex items-center gap-2 px-4 py-3 cursor-pointer text-sm font-bold text-slate-700 hover:text-brand-teal-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-teal rounded-2xl">
        <Quote className="w-4 h-4" aria-hidden="true" /> Cite this article
      </summary>
      <div className="px-4 pb-4 space-y-3">
        <p className="text-sm text-slate-700 leading-relaxed break-words select-all">{text}</p>
        <div className="flex flex-wrap gap-2" aria-live="polite">
          <button type="button" className={button} onClick={() => void copy("text")}>
            {copied === "text" ? <Check className="w-3.5 h-3.5 text-brand-teal" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />} {copied === "text" ? "Copied" : "Copy citation"}
          </button>
          <button type="button" className={button} onClick={() => void copy("bibtex")}>
            {copied === "bibtex" ? <Check className="w-3.5 h-3.5 text-brand-teal" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />} {copied === "bibtex" ? "Copied" : "Copy BibTeX"}
          </button>
        </div>
      </div>
    </details>
  );
}
