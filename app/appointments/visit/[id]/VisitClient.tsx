"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import VisitRating from "@/components/patient/VisitRating";
import ProfileShell from "@/components/patient/ProfileShell";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { legacyDoctorSlug } from "@/data/patient";
import { TOO_FAR, type PublicVisit, type VisitToken } from "@/lib/visit/types";

// The visit page (Vita vision, Phase 4): where the WhatsApp confirmation's and reminders' "Visit details" button lands, linked from
// My appointments and from Vita. Before the visit: when and where, directions and the hospital's own visit guide. On the day: "I've
// reached: check me in" gets a queue token from 1HMS (it checks the patient is at the hospital), then the token, who is being seen and
// the expected wait, refreshed every 30 seconds. After the visit: the follow-up the doctor asked for, a rating marked as from a real visit, and the ask to review Doctor
// Dekho on Google (VisitRating, GoogleReviewAsk).

const REFRESH_MS = 30_000;

type CheckIn = "idle" | "locating" | "sending" | "too_far" | "no_location" | "failed";

export default function VisitClient({ appointmentId }: { appointmentId: string }) {
  const { t } = useTranslation();
  const [visit, setVisit] = useState<PublicVisit | null>(null);
  const [missing, setMissing] = useState(false);
  const [checkIn, setCheckIn] = useState<CheckIn>("idle");

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/public/appointments/${appointmentId}/visit`, { cache: "no-store" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body?.visit) {
        setMissing(true);
        return;
      }
      setVisit(body.visit as PublicVisit);
    } catch {
      setMissing(true);
    }
  }, [appointmentId]);

  useEffect(() => {
    void load();
  }, [load]);

  // On the day, keep the token and the wait current.
  const live = !!visit && visit.isToday && !visit.cancelled && !visit.completed;
  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => void load(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [live, load]);

  const doCheckIn = () => {
    if (!("geolocation" in navigator)) {
      setCheckIn("no_location");
      return;
    }
    setCheckIn("locating");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setCheckIn("sending");
        try {
          const res = await fetch(`/api/public/appointments/${appointmentId}/checkin`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          });
          const body = await res.json().catch(() => ({}));
          if (res.ok && body?.success !== false) {
            setCheckIn("idle");
            await load();
          } else setCheckIn(TOO_FAR.test(String(body?.message ?? "")) ? "too_far" : "failed");
        } catch {
          setCheckIn("failed");
        }
      },
      () => setCheckIn("no_location"),
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  };

  if (missing) {
    return (
      <Shell>
        <p role="alert" className="rounded-[14px] bg-white p-5 text-dd-text">{t("visit.notFound")}</p>
      </Shell>
    );
  }
  if (!visit) {
    return (
      <Shell>
        <p className="p-5 text-sm text-dd-dim">{t("visit.loading")}</p>
      </Shell>
    );
  }

  const g = visit.guide ?? {};
  const when = new Date(`${visit.date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  const doctorHref = `/doctors/${legacyDoctorSlug({ id: visit.doctorId, name: visit.doctorName, specialty: "" }, visit.city ?? undefined)}`;
  const guideRows: [string, string | null | undefined][] = [
    [t("visit.landmark"), g.landmark],
    [t("visit.entrance"), g.entranceNote],
    [t("visit.registration"), g.registrationDesk],
    [t("visit.opd"), g.opdLocation],
    [t("visit.parking"), g.parkingNote],
    [t("visit.payment"), g.paymentNote],
  ];

  return (
    <Shell>
      <section className="rounded-[14px] border border-dd-line bg-white p-4" aria-label={t("visit.title")}>
        <h1 className="font-display text-[22px] font-bold leading-tight tracking-[-0.02em] text-dd-ink">{visit.doctorName}</h1>
        <p className="mt-0.5 text-dd-text">{visit.hospitalName}</p>
        <div className="mt-3 grid gap-1.5 text-sm text-dd-text">
          <span className="">{when}</span>
          {visit.time && <span className="">{visit.time}</span>}
          {(visit.address || visit.city) && (
            <span className="">{[visit.address, visit.city].filter(Boolean).join(", ")}</span>
          )}
        </div>
        <p className="mt-2 text-sm text-dd-dim">
          {t("vita.bookingId")}: {visit.reference}
        </p>
        <p className={`mt-2 text-sm font-semibold ${visit.cancelled ? "text-[#a3301a]" : visit.confirmed ? "text-dd-teal" : "text-dd-text"}`}>
          {visit.cancelled ? t("visit.cancelled") : visit.completed ? t("visit.completed") : visit.confirmed ? t("visit.confirmed") : t("visit.requested")}
        </p>
        {!visit.cancelled && !visit.completed && (
          <div className="mt-4 flex flex-wrap gap-2">
            <a href={visit.mapUrl} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-dd-teal px-4 font-bold text-white">
              {t("vita.directions")}
            </a>
            {visit.contact && (
              <a href={`tel:${visit.contact}`}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-dd-edge bg-white px-4 font-semibold text-dd-ink">
                {t("vita.callHospital")}
              </a>
            )}
          </div>
        )}
      </section>

      {visit.token?.tokenNo ? <TokenCard token={visit.token} /> : null}

      {visit.isToday && !visit.cancelled && !visit.completed && !visit.token?.tokenNo && (
        <section className="rounded-2xl border-2 border-dd-teal bg-white p-4" aria-label={t("visit.arrivedTitle")}>
          <h2 className="font-sans text-base font-bold tracking-normal text-dd-ink">{t("visit.arrivedTitle")}</h2>
          <p className="mt-1 text-sm text-dd-text">{visit.canCheckIn ? t("visit.arrivedSteps") : t("visit.arrivedNoCheckIn")}</p>
          {visit.canCheckIn && (
            <button type="button" onClick={doCheckIn} disabled={checkIn === "locating" || checkIn === "sending"}
              className="mt-3 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-dd-teal px-4 text-base font-bold text-white disabled:opacity-60">
                            {checkIn === "locating" || checkIn === "sending" ? t("visit.checkingIn") : t("visit.checkIn")}
            </button>
          )}
          {checkIn === "too_far" && <p role="alert" className="mt-2 text-sm font-semibold text-[#a3301a]">{t("visit.tooFar")}</p>}
          {checkIn === "no_location" && <p role="alert" className="mt-2 text-sm font-semibold text-[#a3301a]">{t("visit.locationNeeded")}</p>}
          {checkIn === "failed" && <p role="alert" className="mt-2 text-sm font-semibold text-[#a3301a]">{t("visit.checkInFailed")}</p>}
        </section>
      )}

      {!visit.cancelled && !visit.completed && (
        <section className="rounded-[14px] border border-dd-line bg-white p-4" aria-label={t("visit.findWay")}>
          <h2 className="font-sans text-base font-bold tracking-normal text-dd-ink">{t("visit.findWay")}</h2>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
            {guideRows.filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-dd-dim">{k}</dt>
                <dd className="font-medium text-dd-ink">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-dd-text">{visit.fee != null ? t("visit.payAtCounter", { fee: String(visit.fee) }) : t("visit.payAtCounterNoFee")}</p>
          <p className="text-dd-text">{t("visit.bring")}</p>
          {g.extraNote && <p className="mt-2 text-dd-text">{g.extraNote}</p>}
        </section>
      )}

      {visit.completed && visit.followUpDate && (
        <section className="rounded-[14px] border border-dd-line bg-white p-4" aria-label={t("visit.completed")}>
          {visit.followUpDate && (
            <p className="font-semibold text-dd-text">
              {t("visit.followUp", { date: new Date(`${visit.followUpDate}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long" }) })}
            </p>
          )}
          {visit.followUpDate && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href={`${doctorHref}#book`} className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-dd-teal px-4 font-bold text-white">
                {t("visit.bookFollowUp")}
              </Link>
            </div>
          )}
        </section>
      )}
      {visit.completed && (
        <VisitRating appointmentId={visit.appointmentId} doctorId={visit.doctorId} doctorName={visit.doctorName}
          ratedStars={visit.ratedStars} canRate={visit.canRate} />
      )}
    </Shell>
  );
}

function TokenCard({ token }: { token: VisitToken }) {
  const { t } = useTranslation();
  return (
    <section className="rounded-2xl bg-dd-teal px-5 py-[22px] text-center text-white" aria-label={t("visit.token")}>
      <p className="text-[15px] text-inherit">{t("visit.token")}</p>
      <p className="font-display text-[76px] font-bold leading-[1.1] text-inherit" aria-live="polite">{token.tokenNo}</p>
      {token.currentServingTokenNo ? <p className="text-[17px] font-semibold text-inherit">{t("visit.nowServing", { n: String(token.currentServingTokenNo) })}</p> : null}
      {token.estimatedWaitMinutes ? <p className="text-inherit">{t("visit.wait", { m: String(token.estimatedWaitMinutes) })}</p> : null}
    </section>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <ProfileShell><div className="flex flex-col gap-3">{children}</div></ProfileShell>;
}
