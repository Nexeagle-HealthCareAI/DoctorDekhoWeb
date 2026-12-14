"use client";

import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { useTranslation } from "@/lib/i18n/I18nContext";

// After a visit: asks every patient, the same way whatever they thought of the visit, to write about Doctor Dekho on its own Google
// Business Profile. Google's rules forbid asking only happy patients, offering anything in return or writing the review for them,
// so the card asks plainly, says "good or bad", and opens Google's own review box. Shows nothing when the CMS has no review link.

export default function GoogleReviewAsk() {
  const { t } = useTranslation();
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    fetch("/api/google-review")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (live && typeof d?.url === "string") setUrl(d.url); })
      .catch(() => {});
    return () => { live = false; };
  }, []);

  if (!url) return null;
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 text-sm shadow-sm" aria-label={t("googleReview.title")}>
      <p className="font-bold text-slate-900">{t("googleReview.title")}</p>
      <p className="mt-1 text-slate-600">{t("googleReview.body")}</p>
      <a href={url} target="_blank" rel="noopener noreferrer"
        className="mt-3 inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-slate-300 bg-white px-4 font-semibold text-slate-800">
        {t("googleReview.button")} <ExternalLink className="h-4 w-4" aria-hidden="true" />
      </a>
    </section>
  );
}
