"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Phone } from "lucide-react";
import { cn } from "@/lib/utils";
import { opdText, type ScheduleDay } from "@/lib/api/unclaimedShared";

// The clinic's single-use link (sent on WhatsApp only to clinics that opted in): a patient's request with their first name, age and
// gender, and three answers. The patient's mobile is shown only after the clinic confirms. "Stop these messages" works at any time.

interface View {
  clinicName: string; doctorName: string; patientFirstName: string; patientAge?: number | null; patientGender?: string | null;
  preferredDate: string; preferredSlot: string; days: ScheduleDay[]; answered: boolean; status?: string | null; patientMobile?: string | null;
}
const button = "w-full h-[52px] rounded-2xl font-bold text-[15px] disabled:opacity-60";
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

export default function ClinicLinkClient({ token }: { token: string }) {
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"confirm" | "suggest" | "decline" | null>(null);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [tokenNote, setTokenNote] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [stopped, setStopped] = useState(false);

  useEffect(() => {
    fetch(`/api/public/unclaimed/clinic-link/${encodeURIComponent(token)}`).then(async (r) => {
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setError(d?.message ?? "This link is not valid."); return; }
      setView(d);
      setDate(String(d.preferredDate).slice(0, 10));
    }).catch(() => setError("Could not load this. Please try again."));
  }, [token]);

  const send = async () => {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/public/unclaimed/clinic-link/${encodeURIComponent(token)}/answer`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: mode, date: mode === "decline" ? null : date, time: time || null, tokenNote: tokenNote || null, note: note || null }),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setError(d?.message ?? "Could not save. Please try again."); return; }
    setView(d);
    setMode(null);
  };

  const stop = async () => {
    const res = await fetch(`/api/public/unclaimed/clinic-link/${encodeURIComponent(token)}/stop`, { method: "POST" });
    if (res.ok) setStopped(true);
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-md rounded-[28px] border border-slate-100 bg-white shadow-sm p-5 space-y-4">
        {!view ? (error ? <p role="alert" className="text-sm text-rose-700">{error}</p> : <Loader2 className="w-5 h-5 animate-spin text-brand-teal" />) : (
          <>
            <span className="block text-[10px] font-bold text-brand-teal uppercase tracking-widest">Doctor Dekho · patient request</span>
            <h1 className="font-display text-lg font-bold text-slate-900">{view.clinicName}</h1>
            <dl className="text-sm text-slate-700 space-y-1">
              <div><dt className="inline font-semibold">Doctor: </dt><dd className="inline">{view.doctorName}</dd></div>
              <div><dt className="inline font-semibold">Patient: </dt><dd className="inline">{[view.patientFirstName, view.patientAge, view.patientGender].filter(Boolean).join(", ")}</dd></div>
              <div><dt className="inline font-semibold">Wants: </dt><dd className="inline">{day(view.preferredDate)}, {view.preferredSlot}</dd></div>
              <div><dt className="inline font-semibold">OPD on our page: </dt><dd className="inline">{opdText(view.days)}</dd></div>
            </dl>

            {view.answered ? (
              <div role="status" className="space-y-2">
                <p className="flex gap-2 text-sm text-emerald-800"><CheckCircle2 className="w-4 h-4 mt-0.5" /> Thank you. We’ve told the patient.</p>
                {view.patientMobile && (
                  <a href={`tel:${view.patientMobile}`} className="inline-flex h-11 items-center gap-2 rounded-2xl border border-slate-200 px-4 text-sm font-semibold"><Phone className="w-4 h-4" /> Patient: {view.patientMobile}</a>
                )}
              </div>
            ) : !mode ? (
              <div className="space-y-2">
                <button className={cn(button, "bg-slate-900 text-white")} onClick={() => setMode("confirm")}>Confirm</button>
                <button className={cn(button, "border border-slate-200 text-slate-800")} onClick={() => setMode("suggest")}>Suggest another time</button>
                <button className={cn(button, "text-slate-600")} onClick={() => setMode("decline")}>Can’t see this patient</button>
              </div>
            ) : (
              <div className="space-y-3">
                {mode !== "decline" && (
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-xs text-slate-500">Day<input type="date" className="mt-1 w-full h-11 rounded-xl border border-slate-200 px-2 text-sm" value={date} onChange={(e) => setDate(e.target.value)} /></label>
                    <label className="text-xs text-slate-500">Time (optional)<input type="time" className="mt-1 w-full h-11 rounded-xl border border-slate-200 px-2 text-sm" value={time} onChange={(e) => setTime(e.target.value)} /></label>
                  </div>
                )}
                {mode === "confirm" && <label className="block text-xs text-slate-500">Token or note for the patient (optional)<input className="mt-1 w-full h-11 rounded-xl border border-slate-200 px-3 text-sm" value={tokenNote} onChange={(e) => setTokenNote(e.target.value)} /></label>}
                {mode === "decline" && <label className="block text-xs text-slate-500">Reason (optional)<input className="mt-1 w-full h-11 rounded-xl border border-slate-200 px-3 text-sm" value={note} onChange={(e) => setNote(e.target.value)} /></label>}
                {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
                <button className={cn(button, "bg-slate-900 text-white")} disabled={busy || (mode !== "decline" && !date)} onClick={send}>
                  {mode === "confirm" ? "Confirm for the patient" : mode === "suggest" ? "Send this time to the patient" : "Tell the patient"}
                </button>
                <button className={cn(button, "text-slate-600")} onClick={() => setMode(null)}>Back</button>
              </div>
            )}

            <p className="text-xs text-slate-500 border-t border-slate-100 pt-3">
              Doctor Dekho sends you patients’ requests because your clinic agreed to receive them. We take no fee or commission.{" "}
              {stopped ? <b>You won’t get these messages any more.</b> : <button type="button" className="underline" onClick={stop}>Stop these messages</button>}
            </p>
          </>
        )}
      </div>
    </main>
  );
}
