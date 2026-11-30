"use client";

import { useMemo, useState } from "react";
import { CalendarCheck, Loader2, Moon, Sun, Sunset } from "lucide-react";
import PhoneVerification from "@/components/patient/PhoneVerification";
import { usePatientAuth } from "@/hooks/usePatientAuth";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { cn } from "@/lib/utils";
import { trackEvent } from "@/lib/analytics";
import { clock, nextOpdDates, type UnclaimedChamber } from "@/lib/api/unclaimed";

// "Appointment request · Reserve your visit" for an unclaimed doctor, styled like the partner BookingPanel. Only the doctor's OPD days
// can be picked, and the patient sees before sending that we confirm with the clinic (never an instant booking) and what is shared.

export const CONSENT_TEXT =
  "Doctor Dekho will contact the clinic to arrange this. We share your name, mobile number and preferred time with the clinic only for this request.";

const SLOTS = [
  { id: "morning", label: "Morning", icon: Sun },
  { id: "afternoon", label: "Afternoon", icon: Sunset },
  { id: "evening", label: "Evening", icon: Moon },
] as const;

interface Sent { reference: string; promise: string }

export default function RequestPanel({ doctorId, doctorName, chambers }: { doctorId: string; doctorName: string; chambers: UnclaimedChamber[] }) {
  const { isLoggedIn, isLoading, refetch } = usePatientAuth();
  const { locale } = useTranslation();
  const [chamberId, setChamberId] = useState(chambers.find((c) => c.isPrimary)?.chamberId ?? chambers[0]?.chamberId ?? "");
  const chamber = chambers.find((c) => c.chamberId === chamberId);
  const dates = useMemo(() => (chamber ? nextOpdDates(chamber.days, new Date()) : []), [chamber]);
  const [date, setDate] = useState<string>("");
  const [slot, setSlot] = useState<string>("");
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);

  const send = async () => {
    if (!date || !slot) return setError("Choose a day and a time of day.");
    if (!name.trim()) return setError("Add the patient's name.");
    if (!agree) return setError("Please agree to share your details with the clinic for this request.");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/public/unclaimed/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doctorId, chamberId, preferredDate: date, preferredSlot: slot, patientName: name.trim(), patientAge: age ? Number(age) : null,
          consent: true, consentText: CONSENT_TEXT, language: locale === "hi" || locale === "hinglish" ? locale : "en", source: "web",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) { await refetch(); return setError("Please verify your number again."); }
      if (!res.ok) return setError(data?.message ?? "Could not send the request. Please try again.");
      trackEvent("unclaimed_request_sent");
      setSent({ reference: data.reference, promise: data.promise });
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div className="rounded-3xl border border-slate-200/80 bg-white shadow-sm p-5 space-y-3" role="status">
        <span className="block text-[10px] font-bold text-brand-teal uppercase tracking-widest">Request sent</span>
        <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2"><CalendarCheck className="w-5 h-5 text-brand-teal" /> We’re asking the clinic</h3>
        <p className="text-sm text-slate-600">
          Your request <b>{sent.reference}</b> for {doctorName} has reached our team. We’ll confirm with the clinic and message you on WhatsApp {sent.promise}.
        </p>
        <p className="text-xs text-slate-500">This is not confirmed yet. Please don’t go until you get the confirmation.</p>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
      <div className="p-5 border-b border-slate-100 bg-gradient-to-r from-teal-50/60 to-white">
        <span className="block text-[10px] font-bold text-brand-teal uppercase tracking-widest">Appointment request</span>
        <h3 className="text-base font-extrabold text-slate-900">Reserve your visit</h3>
        <p className="text-xs text-slate-500 mt-0.5">We confirm with the clinic within 2 hours, 9 am–7 pm. Requests after 6 pm are confirmed by 10 am.</p>
      </div>
      <div className="p-5 space-y-5">
        {chambers.length > 1 && (
          <label className="block">
            <span className="block text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-2">Where</span>
            <select className="w-full h-12 rounded-2xl border border-slate-200 px-3 text-sm" value={chamberId} onChange={(e) => { setChamberId(e.target.value); setDate(""); }}>
              {chambers.map((c) => <option key={c.chamberId} value={c.chamberId}>{c.clinic.name}, {c.clinic.city}</option>)}
            </select>
          </label>
        )}
        <fieldset>
          <legend className="block text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-2">Day (OPD days only)</legend>
          {dates.length === 0 ? <p className="text-sm text-slate-500">The OPD days aren’t known. Please call the clinic.</p> : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {dates.map((d) => {
                const iso = d.toISOString().slice(0, 10);
                const on = date === iso;
                return (
                  <button key={iso} type="button" aria-pressed={on} onClick={() => setDate(iso)}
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
          <legend className="block text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-2">Time of day</legend>
          <div className="grid grid-cols-3 gap-2">
            {SLOTS.map((s) => (
              <button key={s.id} type="button" aria-pressed={slot === s.id} onClick={() => setSlot(s.id)}
                className={cn("h-11 rounded-2xl border text-sm font-semibold flex items-center justify-center gap-1.5", slot === s.id ? "border-brand-teal bg-teal-50 text-teal-800" : "border-slate-200 text-slate-700")}>
                <s.icon className="w-4 h-4" /> {s.label}
              </button>
            ))}
          </div>
        </fieldset>

        {isLoading ? <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 animate-spin text-brand-teal" /></div>
          : !isLoggedIn ? (
            <div className="space-y-2">
              <p className="text-sm text-slate-600">Verify your WhatsApp number so we can send you the confirmation.</p>
              <PhoneVerification onVerified={() => { void refetch(); }} />
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <label className="col-span-2 block"><span className="block text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-1">Patient’s name</span>
                  <input className="w-full h-12 rounded-2xl border border-slate-200 px-3 text-sm" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
                <label className="block"><span className="block text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-1">Age</span>
                  <input className="w-full h-12 rounded-2xl border border-slate-200 px-3 text-sm" inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 3))} /></label>
              </div>
              <label className="flex gap-2.5 items-start text-[13px] text-slate-600 leading-relaxed">
                <input type="checkbox" className="mt-0.5 w-5 h-5 accent-slate-900 shrink-0" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                {CONSENT_TEXT}
              </label>
              {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
              <button type="button" disabled={busy} onClick={send}
                className="w-full h-[52px] rounded-2xl bg-slate-900 text-white font-bold text-[15px] disabled:opacity-60">
                {busy ? "Sending…" : "Send request"}
              </button>
            </div>
          )}
      </div>
    </div>
  );
}
