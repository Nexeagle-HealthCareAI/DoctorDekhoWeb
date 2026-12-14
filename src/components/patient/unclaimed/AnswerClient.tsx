"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { CONSENT_TEXT } from "./RequestPanel";
import GoogleReviewAsk from "../GoogleReviewAsk";

// The page a WhatsApp button opens: track a request, "can't come", accept another time, "did you go", private feedback, another time
// after a missed visit, the free follow-up. Opening the link changes nothing (WhatsApp and browsers open links to preview them):
// the patient taps a button here to answer. After "I went" and the private questions, every patient is asked the same way to
// write about Doctor Dekho on Google (GoogleReviewAsk); the private answers never decide whether they are asked.

export type AnswerAction = "track" | "cant-come" | "accept" | "other-doctor" | "went" | "didnt-go" | "followup-yes" | "followup-no";

interface RequestView {
  reference: string; doctorId: string; doctorName: string; clinicName: string; clinicCity?: string | null; status: string;
  preferredDate: string; preferredSlot: string; confirmedDate?: string | null; confirmedTime?: string | null; tokenNote?: string | null;
  suggestedDate?: string | null; suggestedTime?: string | null; followUpDueOn?: string | null; canAnswer: string[]; feedbackGiven: boolean;
}
interface Partner { doctorId: string; name: string; specialty?: string | null; hospitalName: string; city: string }

const STATUS: Record<string, string> = {
  new: "We're asking the clinic", calling: "We're calling the clinic", sent: "We've asked the clinic", suggested: "The clinic offered another time",
  confirmed: "Confirmed", declined: "The clinic couldn't take this", expired: "We couldn't reach the clinic in time", cancelled: "Cancelled",
  visited: "Visited", no_show: "Missed",
};
const day = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }) : "");
const button = "w-full h-[52px] rounded-2xl font-bold text-[15px] disabled:opacity-60";

async function post(token: string, body: Record<string, unknown>) {
  const res = await fetch(`/api/public/unclaimed/answers/${encodeURIComponent(token)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { ok: res.ok, data: await res.json().catch(() => ({})) };
}

export default function AnswerClient({ token, action }: { token: string; action: AnswerAction }) {
  const [view, setView] = useState<RequestView | null>(null);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<"ask" | "feedback" | "rebook" | "done">("ask");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [overall, setOverall] = useState("");
  const [onTime, setOnTime] = useState("");
  const [date, setDate] = useState("");
  const [slot, setSlot] = useState("morning");
  const [agree, setAgree] = useState(false);
  const [visited, setVisited] = useState(false);

  useEffect(() => {
    fetch(`/api/public/unclaimed/answers/${encodeURIComponent(token)}`).then(async (r) => {
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setError(d?.message ?? "This link is not valid."); return; }
      setView(d.request);
      setPartners(d.alternatives ?? []);
    }).catch(() => setError("Could not load this. Please try again."));
  }, [token]);

  const answer = async (body: Record<string, unknown>, next: typeof step, done: string) => {
    setBusy(true);
    setError(null);
    const r = await post(token, body);
    setBusy(false);
    if (!r.ok) { setError(r.data?.message ?? "Could not save. Please try again."); return; }
    if (r.data?.extra?.alternatives) setPartners(r.data.extra.alternatives);
    setMessage(done);
    setStep(next);
  };

  if (error && !view) return <Shell><p role="alert" className="text-sm text-rose-700">{error}</p></Shell>;
  if (!view) return <Shell><Loader2 className="w-5 h-5 animate-spin text-brand-teal" /></Shell>;
  const can = (a: string) => view.canAnswer.includes(a);
  const when = view.confirmedDate ? `${day(view.confirmedDate)}${view.confirmedTime ? `, ${view.confirmedTime}` : ""}` : `${day(view.preferredDate)}, ${view.preferredSlot}`;

  return (
    <Shell>
      <span className="block text-[10px] font-bold text-brand-teal uppercase tracking-widest">Request {view.reference}</span>
      <h1 className="font-display text-lg font-bold text-slate-900">{view.doctorName}</h1>
      <p className="text-sm text-slate-600">{view.clinicName}{view.clinicCity ? `, ${view.clinicCity}` : ""} · {when}</p>
      <p className="text-sm font-semibold text-slate-800">{STATUS[view.status] ?? view.status}{view.tokenNote ? ` · ${view.tokenNote}` : ""}</p>
      {message && <p role="status" className="flex gap-2 text-sm text-emerald-800"><CheckCircle2 className="w-4 h-4 mt-0.5" /> {message}</p>}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}

      {step === "ask" && action === "went" && can("went") && (
        <button className={cn(button, "bg-slate-900 text-white")} disabled={busy} onClick={() => { setVisited(true); void answer({ action: "went" }, "feedback", "Thank you for telling us."); }}>Yes, I went</button>
      )}
      {step === "ask" && action === "didnt-go" && can("didnt_go") && (
        <button className={cn(button, "bg-slate-900 text-white")} disabled={busy} onClick={() => answer({ action: "didnt_go" }, "rebook", "Thank you for telling us.")}>No, I didn’t go</button>
      )}
      {step === "ask" && action === "cant-come" && can("cant_come") && (
        <button className={cn(button, "bg-slate-900 text-white")} disabled={busy} onClick={() => answer({ action: "cant_come" }, "rebook", "Cancelled. The clinic won't expect you.")}>Yes, cancel this visit</button>
      )}
      {step === "ask" && action === "accept" && can("accept") && (
        <button className={cn(button, "bg-slate-900 text-white")} disabled={busy} onClick={() => answer({ action: "accept" }, "done", "Confirmed. We've sent the details on WhatsApp.")}>
          Accept {day(view.suggestedDate)}{view.suggestedTime ? `, ${view.suggestedTime}` : ""}
        </button>
      )}
      {step === "ask" && action === "other-doctor" && can("other_doctor") && (
        <button className={cn(button, "bg-slate-900 text-white")} disabled={busy} onClick={() => answer({ action: "other_doctor" }, "done", "Done. Here are doctors you can book now.")}>Choose another doctor</button>
      )}
      {step === "ask" && action === "followup-no" && can("followup") && (
        <button className={cn(button, "bg-slate-900 text-white")} disabled={busy} onClick={() => answer({ action: "followup_no" }, "done", "Noted. We won't remind you again.")}>Not needed</button>
      )}
      {step === "ask" && action === "followup-yes" && can("followup") && (
        <DayPicker date={date} setDate={setDate} slot={slot} setSlot={setSlot} agree={agree} setAgree={setAgree} busy={busy}
          label={`Free follow-up until ${day(view.followUpDueOn)}`} max={view.followUpDueOn ?? undefined}
          onSend={() => answer({ action: "followup_yes", preferredDate: date, preferredSlot: slot }, "done", "Request sent. We'll confirm with the clinic.")} />
      )}

      {step === "feedback" && (
        <div className="space-y-4">
          <Choice label="How was it overall?" value={overall} set={setOverall} options={[["good", "Good"], ["ok", "OK"], ["not_good", "Not good"]]} />
          <Choice label="Were you seen around the time you were given?" value={onTime} set={setOnTime} options={[["on_time", "Yes"], ["waited_long", "Waited over an hour"]]} />
          <p className="text-xs text-slate-500">Only our team sees this. It is never shown on Doctor Dekho.</p>
          <button className={cn(button, "bg-slate-900 text-white")} disabled={busy || (!overall && !onTime)} onClick={() => answer({ action: "feedback", overall: overall || null, onTime: onTime || null }, "done", "Thank you. This helps us check the clinics we list.")}>Send</button>
        </div>
      )}

      {step === "rebook" && (
        <div className="space-y-3">
          <p className="text-sm font-semibold text-slate-800">Want another time?</p>
          <DayPicker date={date} setDate={setDate} slot={slot} setSlot={setSlot} agree={agree} setAgree={setAgree} busy={busy} label={`Another day with ${view.doctorName}`}
            onSend={() => answer({ action: "rebook", choice: "same_doctor", preferredDate: date, preferredSlot: slot }, "done", "Request sent. We'll confirm with the clinic.")} />
          <button className={cn(button, "border border-slate-200 text-slate-800")} disabled={busy} onClick={() => answer({ action: "rebook", choice: "other_doctor" }, "done", "Here are doctors you can book now.")}>Another doctor</button>
          <button className={cn(button, "text-slate-600")} disabled={busy} onClick={() => answer({ action: "rebook", choice: "no_thanks" }, "done", "Okay. Take care.")}>No thanks</button>
        </div>
      )}

      {step === "done" && visited && <GoogleReviewAsk />}

      {step === "ask" && action === "track" && view.status === "confirmed" && <p className="text-sm text-slate-600">Carry the WhatsApp confirmation. Fees and timings may change: the clinic has the final word.</p>}
      {partners.length > 0 && (step === "done" || action === "track") && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-slate-800">Doctors you can book now</p>
          {partners.map((p) => (
            <p key={p.doctorId} className="text-sm text-slate-700"><b>{p.name}</b>, {p.specialty} · {p.hospitalName}, {p.city}</p>
          ))}
          <Link href="/" className="inline-flex h-10 items-center rounded-2xl bg-slate-900 px-4 text-sm font-bold text-white">Find a doctor</Link>
        </div>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="min-h-screen bg-slate-50 px-4 py-8"><div className="mx-auto max-w-md rounded-[28px] border border-slate-100 bg-white shadow-sm p-5 space-y-4">{children}</div></main>;
}

function Choice({ label, value, set, options }: { label: string; value: string; set: (v: string) => void; options: [string, string][] }) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-slate-800 mb-2">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([v, l]) => (
          <button key={v} type="button" aria-pressed={value === v} onClick={() => set(v)}
            className={cn("h-11 px-4 rounded-2xl border text-sm font-semibold", value === v ? "border-teal-500 bg-teal-50 text-teal-800" : "border-slate-200 text-slate-700")}>{l}</button>
        ))}
      </div>
    </fieldset>
  );
}

function DayPicker({ date, setDate, slot, setSlot, agree, setAgree, busy, label, max, onSend }: {
  date: string; setDate: (v: string) => void; slot: string; setSlot: (v: string) => void; agree: boolean; setAgree: (v: boolean) => void;
  busy: boolean; label: string; max?: string; onSend: () => void;
}) {
  const today = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
  return (
    <div className="space-y-3 rounded-2xl border border-slate-100 p-3">
      <p className="text-sm text-slate-700">{label}</p>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-slate-500">Day<input type="date" className="mt-1 w-full h-11 rounded-xl border border-slate-200 px-2 text-sm" min={today} max={max?.slice(0, 10)} value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="text-xs text-slate-500">Time of day
          <select className="mt-1 w-full h-11 rounded-xl border border-slate-200 px-2 text-sm" value={slot} onChange={(e) => setSlot(e.target.value)}>
            <option value="morning">Morning</option><option value="afternoon">Afternoon</option><option value="evening">Evening</option>
          </select>
        </label>
      </div>
      <label className="flex gap-2 items-start text-[13px] text-slate-600"><input type="checkbox" className="mt-0.5 w-5 h-5" checked={agree} onChange={(e) => setAgree(e.target.checked)} />{CONSENT_TEXT}</label>
      <button type="button" className={cn(button, "bg-slate-900 text-white")} disabled={busy || !date || !agree} onClick={onSend}>Send request</button>
    </div>
  );
}
