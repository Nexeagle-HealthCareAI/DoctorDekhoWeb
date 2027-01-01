"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";
import { SITE_URL } from "@/lib/site";

const BUTTON =
  "inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-dd-line bg-white text-sm font-bold text-dd-text hover:border-dd-teal hover:text-dd-teal transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-dd-teal";

/** The addresses that open each app's own share window with this article filled in. */
export function shareLinks(title: string, url: string) {
  const u = encodeURIComponent(url);
  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${u}`,
  };
}

/** `path` is the article's own address on this site (see articlePath). Pass an article on: WhatsApp, LinkedIn, X, or copy its link. Plain links, so they work without any script except Copy link. */
export default function ArticleShare({ path, title, label = "Share this article" }: { path: string; title: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const url = `${SITE_URL}${path}`;
  const links = shareLinks(title, url);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* no clipboard here (an old browser, or not allowed): the address bar still has the link */
    }
  };
  const out = { target: "_blank", rel: "noopener noreferrer" } as const;
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={label}>
      <span className="text-sm font-semibold text-dd-text mr-1">Share</span>
      <a className={BUTTON} href={links.whatsapp} {...out}>WhatsApp</a>
      <a className={BUTTON} href={links.linkedin} {...out}>LinkedIn</a>
      <a className={BUTTON} href={links.x} {...out}>X</a>
      <button type="button" className={BUTTON} onClick={copy}>
        {copied ? <Check className="w-4 h-4 text-dd-teal" aria-hidden="true" /> : <Link2 className="w-4 h-4" aria-hidden="true" />}
        <span aria-live="polite">{copied ? "Link copied" : "Copy link"}</span>
      </button>
    </div>
  );
}
