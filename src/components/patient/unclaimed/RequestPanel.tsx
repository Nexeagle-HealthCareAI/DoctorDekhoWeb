"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Moon, Sun, Sunset } from "lucide-react";
import PhoneVerification from "@/components/patient/PhoneVerification";
import { usePatientAuth } from "@/hooks/usePatientAuth";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { cn } from "@/lib/utils";
import { trackEvent } from "@/lib/analytics";
import { clock, firstChoice, nextOpdDates, type UnclaimedChamber, slotsFor } from "@/lib/api/unclaimedShared";
import RequestTracker from "./RequestTracker";

// "Appointment request · Reserve your visit" for an unclaimed doctor, styled like the partner BookingPanel. Only the doctor's OPD days
// can be picked. The next day the doctor sits, and the time of day of that sitting, are picked already, and the name used last time on
// this device is filled in, so most patients only tap one button. That button says "Agree and send": the patient sees what is shared
// right above it, and pressing it is their agreement. After sending, a tracker shows where the request is.
// A patient who isn't signed in gives a name and mobile number instead of a WhatsApp code: the team calls them before the clinic, and
// nothing goes to that number on WhatsApp until then. Verifying on WhatsApp stays on offer for those who want updates there.

const NAME_KEY = "dd.patientName";

export const CONSENT_TEXT =
  "Doctor Dekho will contact the clinic to arrange this. We share your name, mobile number and preferred time with the clinic only for this request.";

const SLOTS = [
  { id: "morning", label: "Morning", icon: Sun },
  { id: "afternoon", label: "Afternoon", icon: Sunset },
  { id: "evening", label: "Evening", icon: Moon },
] as const;

interface Sent { reference: string; promise: string; byPhone?: string }

/** A 10-digit Indian mobile from what was typed (spaces, +91 or a leading 0 allowed), or null. */
export function cleanMobile(typed: string): string | null {
  let d = typed.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

export default function RequestPanel({ doctorId, doctorName, chambers }: { doctorId: string; doctorName: string; chambers: UnclaimedChamber[] }) {
  const { isLoggedIn, isLoading, refetch } = usePatientAuth();
  const { locale } = useTranslation();
  const [chamberId, setChamberId] = useState(chambers.find((c) => c.isPrimary)?.chamberId ?? chambers[0]?.chamberId ?? "");
  const chamber = chambers.find((c) => c.chamberId === chamberId);
  const dates = useMemo(() => (chamber ? nextOpdDates(chamber.days, new Date()) : []), [chamber]);
  const first = useMemo(() => (chamber ? firstChoice(chamber.days, new Date()) : null), [chamber]);
  const [picked, setPicked] = useState<{ date?: string; slot?: string }>({});
  const date = picked.date ?? first?.date ?? "";
  // Only the times of day the doctor sits on the chosen day; a choice that no longer fits falls back to the first that does.
  const dayName = date ? new Date(date).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }) : "";
  const offered = slotsFor(chamber ? chamber.days.filter((x) => x.day === dayName) : []);
  const wanted = picked.slot ?? first?.slot ?? "";
  const slot = offered.includes(wanted as (typeof offered)[number]) ? wanted : offered[0] ?? "";
  const [name, setName] = useState("");
  // The name used last time on this device (read after the first render, so the server and browser agree).
  useEffect(() => { try { const n = localStorage.getItem(NAME_KEY); if (n) setName((cur) => cur || n); } catch { /* fine */ } }, []);
  const [age, setAge] = useState("");
  const [mobile, setMobile] = useState("");
  const [useWhatsApp, setUseWhatsApp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);

  const send = async () => {
    if (!date || !slot) return setError("Choose a day and a time of day.");
    if (!name.trim()) return setError("Add the patient's name.");
    const byPhone = !isLoggedIn;
    const number = byPhone ? cleanMobile(mobile) : null;
    if (byPhone && !number) return setError("Add a 10-digit mobile number we can call.");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(byPhone ? "/api/public/unclaimed/requests/by-phone" : "/api/public/unclaimed/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doctorId, chamberId, preferredDate: date, preferredSlot: slot, patientName: name.trim(), patientAge: age ? Number(age) : null,
          consent: true, consentText: CONSENT_TEXT, language: locale === "hi" || locale === "hinglish" ? locale : "en", source: "web",
          ...(byPhone ? { mobile: number } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) { await refetch(); return setError("Please verify your number again."); }
      if (!res.ok) return setError(data?.message ?? "Could not send the request. Please try again.");
      trackEvent("unclaimed_request_sent", { doctorId, metadata: { verified: !byPhone } });
      try { localStorage.setItem(NAME_KEY, name.trim()); } catch { /* fine */ }
      setSent({ reference: data.reference, promise: data.promise, byPhone: number ?? undefined });
    } finally {
      setBusy(false);
    }
  };

  if (sent?.byPhone) return (
    <div role="status" aria-label={`Request ${sent.reference}`} className="rounded-3xl border border-slate-200/80 bg-white shadow-sm p-5 space-y-2">
      <span className="block text-[10px] font-bold text-brand-teal-ink uppercase tracking-widest">Request sent</span>
      <h3 className="text-base font-extrabold text-slate-900">Reference {sent.reference}</h3>
      <p className="text-sm text-slate-600 leading-relaxed">
        The Doctor Dekho team will call you on <b>{sent.byPhone.replace(/(\d{5})(\d{5})/, "$1 $2")}</b> {sent.promise} to confirm your visit to {doctorName}.
        Please keep your phone close.
      </p>
      <p className="text-xs text-slate-500">Wrong number? Send the request again with the right one.</p>
    </div>
  );
  if (sent) return <RequestTracker reference={sent.reference} doctorName={doctorName} promise={sent.promise} />;

  return (
    <div className="rounded-3xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
      <div className="p-5 border-b border-slate-100 bg-gradient-to-r from-teal-50/60 to-white">
        <span className="block text-[10px] font-bold text-brand-teal-ink uppercase tracking-widest">Appointment request</span>
        <h3 className="text-base font-extrabold text-slate-900">Reserve your visit</h3>
        <p className="text-xs text-slate-500 mt-0.5">We confirm with the clinic within 2 hours, 9 am–7 pm. Requests after 6 pm are confirmed by 10 am.</p>
      </div>
      <div className="p-5 space-y-5">
        {chambers.length > 1 && (
          <label className="block">
            <span className="block text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-2">Where</span>
            <select className="w-full h-12 rounded-2xl border border-slate-200 px-3 text-sm" value={chamberId} onChange={(e) => { setChamberId(e.target.value); setPicked({}); }}>
              {chambers.map((c) => <option key={c.chamberId} value={c.chamberId}>{c.clinic.name}, {c.clinic.city}</option>)}
            </select>
          </label>
        )}
        <fieldset>
          <legend className="block text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-2">Day (OPD days only)</legend>
          {dates.length === 0 ? <p className="text-sm text-slate-500">The OPD days aren’t known. Please call the clinic.</p> : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {dates.map((d) => {
                const iso = d.toISOString().slice(0, 10);
                const on = date === iso;
                return (
                  <button key={iso} type="button" aria-pressed={on} onClick={() => setPicked({ ...picked, date: iso })}
                    className={cn("rounded-2xl border px-2 py-2 text-center", on ? "border-brand-teal bg-teal-50 text-teal-800" : "border-slate-200 text-slate-700")}>
                    <span className="block text-[11px] font-bold">{d.toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" })}</span>
                    <span className="block text-[11px]">{d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" })}</span>
                  </button>
                );
              })}
            </div>
          )}
          {chamber && chamber.days.length > 0 && date && (
            <p className="text-xs text-slate-500 mt-2">OPD {chamber.days.filter((x) => x.day === new Date(date).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })).map((x) => `${clock(x.from)} – ${clock(x.to)}`).join(", ")}</p>
          )}
        </fieldset>
        <fieldset>
          <legend className="block text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-2">Time of day</legend>
          <div className={cn("grid gap-2", offered.length === 1 ? "grid-cols-1" : offered.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
            {SLOTS.filter((s) => offered.includes(s.id)).map((s) => (
              <button key={s.id} type="button" aria-pressed={slot === s.id} onClick={() => setPicked({ ...picked, slot: s.id })}
                className={cn("h-11 rounded-2xl border text-sm font-semibold flex items-center justify-center gap-1.5", slot === s.id ? "border-brand-teal bg-teal-50 text-teal-800" : "border-slate-200 text-slate-700")}>
                <s.icon className="w-4 h-4" /> {s.label}
              </button>
            ))}
          </div>
        </fieldset>

        {isLoading ? <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 animate-spin text-brand-teal-ink" /></div>
          : !isLoggedIn && useWhatsApp ? (
            <div className="space-y-2">
              <p className="text-sm text-slate-600">Verify your WhatsApp number so we can send you the confirmation there.</p>
              <PhoneVerification onVerified={() => { void refetch(); }} />
              <button type="button" className="text-xs font-semibold text-brand-teal-ink underline" onClick={() => setUseWhatsApp(false)}>Send without WhatsApp</button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <label className="col-span-2 block"><span className="block text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-1">Patient’s name</span>
                  <input className="w-full h-12 rounded-2xl border border-slate-200 px-3 text-sm" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
                <label className="block"><span className="block text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-1">Age</span>
                  <input className="w-full h-12 rounded-2xl border border-slate-200 px-3 text-sm" inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 3))} /></label>
              </div>
              {!isLoggedIn && (
                <label className="block"><span className="block text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-1">Mobile number</span>
                  <input className="w-full h-12 rounded-2xl border border-slate-200 px-3 text-sm" type="tel" inputMode="tel" autoComplete="tel" placeholder="10-digit mobile"
                    value={mobile} onChange={(e) => setMobile(e.target.value.replace(/[^\d+ ]/g, "").slice(0, 16))} required />
                  <span className="block text-xs text-slate-500 mt-1">The Doctor Dekho team calls this number to confirm.</span></label>
              )}
              <p className="text-[13px] text-slate-600 leading-relaxed">{CONSENT_TEXT}</p>
              {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
              <button type="button" disabled={busy} onClick={send}
                className="w-full h-[52px] rounded-2xl bg-slate-900 text-white font-bold text-[15px] disabled:opacity-60">
                {busy ? "Sending…" : "Agree and send request"}
              </button>
              {!isLoggedIn && (
                <button type="button" className="block w-full text-center text-xs font-semibold text-brand-teal-ink underline" onClick={() => setUseWhatsApp(true)}>
                  Prefer updates on WhatsApp? Verify your number instead
                </button>
              )}
            </div>
          )}
      </div>
    </div>
  );
}
