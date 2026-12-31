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

export default function VisitRating({ appointmentId, doctorId, doctorName, ratedStars, canRate, plain = false }:
  { appointmentId: string; doctorId: string; doctorName: string; ratedStars?: number | null; canRate?: boolean; /** Inside a visit card: no frame, no Google ask, and the patient is told why it is asked now. */ plain?: boolean }) {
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
        <p role="status" className="flex items-center gap-2 text-sm text-dd-text">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {justSent ? t("rate.thanks") : t("rate.already", { n: String(done) })}
        </p>
        {!plain && <GoogleReviewAsk />}
      </>
    );

  return (
    <section className={cn("text-sm", !plain && "rounded-[14px] border border-dd-line bg-white p-4")} aria-label={t("rate.title", { doctor: doctorName })}>
      <p className="font-bold text-dd-ink">{t("rate.title", { doctor: doctorName })}</p>
      <div className="mt-3 flex gap-1" role="radiogroup" aria-label={t("rate.title", { doctor: doctorName })}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={t("rate.star", { n: String(n) })}
            onClick={() => setStars(n)} className="flex h-12 w-12 items-center justify-center rounded-xl">
            <Star className={cn("h-8 w-8", n <= stars ? "fill-dd-teal text-dd-teal" : "text-dd-edge")} aria-hidden="true" />
          </button>
        ))}
      </div>
      {stars === 0 && <p className="mt-1 text-dd-dim">{t("visits.whyNow")}</p>}
      {stars > 0 && (
        <div className="mt-3 space-y-3">
          <label className="block">
            <span className="text-dd-text">{t("rate.commentLabel")}</span>
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} rows={3}
              className="mt-1 w-full rounded-[10px] border-[1.5px] border-dd-edge p-3 text-base" />
          </label>
          <label className="block">
            <span className="text-dd-text">{t("rate.nameLabel")}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40}
              className="mt-1 h-12 w-full rounded-[10px] border-[1.5px] border-dd-edge px-3 text-base" />
          </label>
          <p className="text-[13px] text-dd-dim">{t("rate.public")}</p>
          {error && <p role="alert" className="font-semibold text-[#a3301a]">{error}</p>}
          <button type="button" onClick={send} disabled={busy}
            className="inline-flex min-h-[48px] items-center rounded-xl bg-dd-teal px-5 font-bold text-white disabled:opacity-60">
            {t("rate.send")}
          </button>
        </div>
      )}
    </section>
  );
}
