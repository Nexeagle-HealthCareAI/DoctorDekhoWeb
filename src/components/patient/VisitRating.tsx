"use client";

import { useState } from "react";
import { CheckCircle2, Star } from "lucide-react";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { markRated } from "@/lib/ratingGuard";
import { cn } from "@/lib/utils";
import GoogleReviewAsk from "./GoogleReviewAsk";

// The rating on the visit page, after the doctor has marked the visit complete. The after-visit WhatsApp message brings the patient
// here. 1HMS checks that the appointment is a finished Doctor Dekho visit with this doctor and shows the rating on the doctor's page
// as "Visited through Doctor Dekho". Then, for everyone, the Google ask.

export default function VisitRating({ appointmentId, doctorId, doctorName, ratedStars, canRate }:
  { appointmentId: string; doctorId: string; doctorName: string; ratedStars?: number | null; canRate?: boolean }) {
  const { t } = useTranslation();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(ratedStars ?? null);
  const [justSent, setJustSent] = useState(false);

  if (done == null && !canRate) return null;

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/public/doctors/${encodeURIComponent(doctorId)}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: stars, comment: comment.trim() || undefined, authorName: name.trim() || undefined, appointmentId }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body?.success) {
        setError(typeof body?.message === "string" && body.message ? body.message : t("rate.failed"));
        return;
      }
      markRated(doctorId, stars);
      setDone(stars);
      setJustSent(true);
    } catch {
      setError(t("rate.failed"));
    } finally {
      setBusy(false);
    }
  };

  if (done != null)
    return (
      <>
        <p role="status" className="flex items-center gap-2 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {justSent ? t("rate.thanks") : t("rate.already", { n: String(done) })}
        </p>
        <GoogleReviewAsk />
      </>
    );

  return (
    <section className="rounded-3xl bg-white p-5 text-sm shadow-sm" aria-label={t("rate.title", { doctor: doctorName })}>
      <p className="font-bold text-slate-900">{t("rate.title", { doctor: doctorName })}</p>
      <div className="mt-3 flex gap-1" role="radiogroup" aria-label={t("rate.title", { doctor: doctorName })}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={t("rate.star", { n: String(n) })}
            onClick={() => setStars(n)} className="flex h-12 w-12 items-center justify-center rounded-xl">
            <Star className={cn("h-8 w-8", n <= stars ? "fill-amber-400 text-amber-400" : "text-slate-300")} aria-hidden="true" />
          </button>
        ))}
      </div>
      {stars > 0 && (
        <div className="mt-3 space-y-3">
          <label className="block">
            <span className="text-slate-700">{t("rate.commentLabel")}</span>
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} rows={3}
              className="mt-1 w-full rounded-2xl border border-slate-300 p-3 text-[15px]" />
          </label>
          <label className="block">
            <span className="text-slate-700">{t("rate.nameLabel")}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40}
              className="mt-1 h-12 w-full rounded-2xl border border-slate-300 px-3 text-[15px]" />
          </label>
          <p className="text-xs text-slate-500">{t("rate.public")}</p>
          {error && <p role="alert" className="text-rose-700">{error}</p>}
          <button type="button" onClick={send} disabled={busy}
            className="inline-flex min-h-[48px] items-center rounded-2xl bg-[#0B5E57] px-5 font-bold text-white disabled:opacity-60">
            {t("rate.send")}
          </button>
        </div>
      )}
    </section>
  );
}
