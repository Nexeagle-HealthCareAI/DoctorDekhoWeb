"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQueries, useQuery } from "@tanstack/react-query";
import ProfileShell, { Loading, PageTitle } from "@/components/patient/ProfileShell";
import VisitRating from "@/components/patient/VisitRating";
import { useGuestAppointments } from "@/hooks/useGuestAppointments";
import { usePatientAuth, type PatientAppointment } from "@/hooks/usePatientAuth";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { indiaDate } from "@/lib/visit/timeWindows";
import type { PublicVisit } from "@/lib/visit/types";

interface AppointmentDocument { attachmentId: string; reportType: string | null; fileName: string | null; storageUrl: string | null }

async function getJson(url: string) {
  const res = await fetch(url);
  return res.json().catch(() => null);
}

type State = "cancelled" | "done" | "asked" | "confirmed" | "past";

function stateOf(a: PatientAppointment): State {
  if (/cancel/i.test(a.status)) return "cancelled";
  if (/complet/i.test(a.status)) return "done";
  if (a.apptDate.slice(0, 10) < indiaDate(0)) return "past";
  return /pending/i.test(a.status) ? "asked" : "confirmed";
}

const LINK = "inline-flex min-h-[44px] items-center font-semibold text-dd-teal underline underline-offset-[3px]";
const RATE_LATEST = 3;

// Papers can be read only by the signed-in owner of the number (the server checks it), so a booking kept on this device alone does not offer them.
function Papers({ id }: { id: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { data, isLoading } = useQuery<AppointmentDocument[]>({
    queryKey: ["appointment-documents", id],
    queryFn: async () => (await getJson(`/api/public/appointments/${id}/documents`))?.documents ?? [],
    enabled: open,
    staleTime: 30_000,
  });
  if (!open) return <button type="button" onClick={() => setOpen(true)} className={LINK}>{t("visits.papers")}</button>;
  if (isLoading) return <p role="status" className="py-3 text-sm text-dd-dim">{t("account.loading")}</p>;
  if (!data?.length) return <p role="status" className="py-3 text-sm text-dd-dim">{t("visits.noPapers")}</p>;
  return (
    <ul className="w-full">
      {data.map((d) => <li key={d.attachmentId}><a href={d.storageUrl ?? undefined} target="_blank" rel="noopener noreferrer" className={`${LINK} break-all`}>{d.fileName || d.reportType || t("visits.papers")}</a></li>)}
    </ul>
  );
}

// "How was the visit?", asked here only once the hospital has marked the visit done and the server says this visit may be rated.
function Rate({ id }: { id: string }) {
  const { data } = useQuery<PublicVisit | null>({ queryKey: ["public-visit", id], queryFn: async () => (await getJson(`/api/public/appointments/${id}/visit`))?.visit ?? null, staleTime: 60_000 });
  if (!data || (!data.canRate && data.ratedStars == null)) return null;
  return <div className="mt-2 border-t border-dd-line pt-3"><VisitRating plain appointmentId={data.appointmentId} doctorId={data.doctorId} doctorName={data.doctorName} ratedStars={data.ratedStars} canRate={data.canRate} /></div>;
}

function VisitCard({ a, papers, rate }: { a: PatientAppointment; papers: boolean; rate: boolean }) {
  const { t, locale } = useTranslation();
  const state = stateOf(a);
  const lang = locale === "hi" ? "hi-IN" : locale === "bn" ? "bn-IN" : "en-IN";
  const day = new Date(`${a.apptDate.slice(0, 10)}T00:00:00`).toLocaleDateString(lang, { weekday: "short", day: "numeric", month: "long" });
  // Until the hospital confirms, the time in the record is only a placeholder, so it is not shown as if it were agreed.
  const time = state === "confirmed" && a.startAt ? new Date(a.startAt).toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit" }) : "";
  const coming = state === "asked" || state === "confirmed";
  return (
    <li className="rounded-[14px] border border-dd-line bg-white px-4 py-3.5">
      <h2 className="font-sans text-base font-bold leading-snug tracking-normal text-dd-ink">{a.doctorName}</h2>
      <p className="text-sm text-dd-dim">{a.hospitalName}</p>
      <p className="mt-0.5 font-semibold">{[day, time].filter(Boolean).join(", ")}</p>
      <p className={`text-sm ${state === "cancelled" ? "text-[#a3301a]" : "text-dd-text"}`}>{t(`visits.${state}`)}</p>
      <div className="-mb-2 mt-1 flex flex-wrap gap-x-6">
        {coming && <Link href={`/appointments/visit/${a.appointmentId}`} className={LINK}>{t("visits.wayAndToken")}</Link>}
        {!coming && <Link href={`/?q=${encodeURIComponent(a.doctorName)}`} className={LINK}>{t("visits.bookAgain")}</Link>}
        {papers && <Papers id={a.appointmentId} />}
      </div>
      {rate && <Rate id={a.appointmentId} />}
    </li>
  );
}

export default function AppointmentsClient() {
  const { t } = useTranslation();
  const { entries, isLoaded } = useGuestAppointments();
  const { isLoggedIn, mobile, appointments: mine, isLoading: checking } = usePatientAuth();

  // Signed in, bookings made on this device under the SAME number are already in the account's list. Those made under
  // another number (for a relative, or by someone else who used this phone) are kept apart and never mixed into "yours".
  const ids = useMemo(() => (isLoaded ? entries.filter((e) => !isLoggedIn || e.mobile !== mobile).map((e) => e.appointmentId) : []), [isLoaded, isLoggedIn, mobile, entries]);
  const found = useQueries({
    queries: ids.map((id) => ({
      queryKey: ["public-appointment", id],
      queryFn: async (): Promise<PatientAppointment | null> => (await getJson(`/api/public/appointments/${id}`))?.appointment ?? null,
      staleTime: 30_000,
    })),
  });

  if (!isLoaded || checking) return <ProfileShell><PageTitle>{t("nav.myVisits")}</PageTitle><Loading /></ProfileShell>;

  const onDevice = found.map((q) => q.data).filter((a): a is PatientAppointment => !!a);
  const loading = found.some((q) => q.isLoading);
  // What is coming, soonest first; then what is over, latest first.
  const order = (list: PatientAppointment[]) => {
    const coming = (a: PatientAppointment) => ["asked", "confirmed"].includes(stateOf(a));
    return [...list].sort((a, b) => Number(coming(b)) - Number(coming(a)) || (coming(a) ? 1 : -1) * a.apptDate.localeCompare(b.apptDate));
  };
  const ask = new Set([...mine, ...onDevice].filter((a) => stateOf(a) === "done").sort((a, b) => b.apptDate.localeCompare(a.apptDate)).slice(0, RATE_LATEST).map((a) => a.appointmentId));
  const list = (items: PatientAppointment[], papers: boolean) => (
    <ul className="flex flex-col gap-2.5">{order(items).map((a) => <VisitCard key={a.appointmentId} a={a} papers={papers} rate={ask.has(a.appointmentId)} />)}</ul>
  );
  const none = mine.length === 0 && onDevice.length === 0;

  return (
    <ProfileShell>
      <PageTitle sub={none && !loading ? t(isLoggedIn ? "visits.noneAccount" : "visits.noneDevice") : undefined}>{t("nav.myVisits")}</PageTitle>
      <div className="flex flex-col gap-4">
        {isLoggedIn && mine.length > 0 && list(mine, true)}
        {onDevice.length > 0 && (
          <section aria-label={t("visits.onDevice")}>
            {isLoggedIn && <h2 className="mb-2 font-sans text-sm font-semibold tracking-normal text-dd-ink">{t("visits.onDevice")}</h2>}
            {list(onDevice, false)}
          </section>
        )}
        {loading && <Loading />}
        <Link href="/" className="flex h-[52px] items-center justify-center rounded-xl bg-dd-teal font-semibold text-white">{t("visits.findDoctor")}</Link>
        {!isLoggedIn && (
          <p className="text-sm text-dd-text">{t("visits.otherPhone")} <Link href="/login?next=/appointments" className={LINK}>{t("account.logIn")}</Link></p>
        )}
      </div>
    </ProfileShell>
  );
}
