"use client";

import { useState } from "react";
import Link from "next/link";
import { BadgeCheck, ShieldCheck } from "lucide-react";

// "Is this you?" for a doctor (or the clinic's staff) on an unclaimed profile. No sign-in and no number to type: the code goes on
// WhatsApp to the clinic's own number that we already have, so only someone at the clinic can finish. Our team then checks the
// registration and calls the clinic once before the "not yet claimed" notice comes off. A name is needed, and the registration number
// when the doctor fills it in (the API asks for it); clinic staff can leave it, and corrections are folded away as optional.

type Step = "who" | "code" | "done" | "call";
const post = async (url: string, body: unknown) => {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { ok: res.ok, status: res.status, data: await res.json().catch(() => ({})) };
};

export default function ClaimClient({ doctorId, doctorName, clinicName, profileHref }: { doctorId: string; doctorName: string; clinicName?: string | null; profileHref: string }) {
  const [step, setStep] = useState<Step>("who");
  const [role, setRole] = useState<"doctor" | "clinic_staff">("doctor");
  const [name, setName] = useState("");
  const [reg, setReg] = useState("");
  const [council, setCouncil] = useState("");
  const [corrections, setCorrections] = useState("");
  const [wantsOneHms, setWantsOneHms] = useState(true);
  const [claimId, setClaimId] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [consent, setConsent] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const start = async () => {
    if (!name.trim()) return setError("Please write your name.");
    if (role === "doctor" && !reg.trim()) return setError("Please give your registration number.");
    setBusy(true); setError(null);
    try {
      const r = await post(`/api/public/unclaimed/doctors/${doctorId}/claim`, {
        claimantName: name.trim(), claimantRole: role, registrationNumber: reg.trim() || null, registrationCouncil: council.trim() || null,
        corrections: corrections.trim() || null, wantsOneHms,
      });
      if (!r.ok) return setError(r.data?.message ?? "Could not start. Please try again.");
      setClaimId(r.data.claimId);
      setSentTo(r.data.sentTo ?? null);
      setStep(r.data.status === "needs_call" ? "call" : "code");
    } finally { setBusy(false); }
  };

  const verify = async () => {
    if (!/^\d{6}$/.test(code)) return setError("The code has 6 digits.");
    setBusy(true); setError(null);
    try {
      const r = await post(`/api/public/unclaimed/claims/${claimId}/verify`, { code, requestLinksConsent: consent });
      if (r.ok) return setStep("done");
      if (r.status === 429) return setStep("call");
      setError(r.data?.message ?? "Could not check the code. Please try again.");
    } finally { setBusy(false); }
  };

  const resend = async () => {
    setBusy(true); setError(null); setNote(null);
    try {
      const r = await post(`/api/public/unclaimed/claims/${claimId}/resend`, {});
      if (r.ok) { setSentTo(r.data.sentTo ?? sentTo); setNote("A new code is on its way."); }
      else setError(r.data?.message ?? "Could not send a new code.");
    } finally { setBusy(false); }
  };

  const field = "w-full h-[52px] rounded-xl border-[1.5px] border-dd-edge bg-white px-3.5 text-base placeholder:text-dd-dim";
  return (
    <section className="rounded-[14px] border border-dd-line bg-white p-5 space-y-4" aria-label="Claim this profile">
      <span className="block text-xs font-bold text-dd-teal">Claim this profile</span>
      <h1 className="font-display text-xl font-bold text-dd-ink">Is this you, {doctorName}?</h1>

      {step === "who" && (
        <>
          <p className="text-[15px] text-dd-text">Claiming is free. We send a code on WhatsApp to {clinicName ? <b>{clinicName}</b> : "the clinic"}&apos;s number we already have, so someone at the clinic needs to be with you.</p>
          <fieldset className="space-y-2">
            <legend className="text-[15px] font-semibold text-dd-ink">Who is filling this in?</legend>
            <label className="flex gap-2 text-[15px]"><input type="radio" name="role" checked={role === "doctor"} onChange={() => setRole("doctor")} /> I am the doctor</label>
            <label className="flex gap-2 text-[15px]"><input type="radio" name="role" checked={role === "clinic_staff"} onChange={() => setRole("clinic_staff")} /> I work at the clinic</label>
          </fieldset>
          <input className={field} maxLength={80} placeholder="Your name" aria-label="Your name" value={name} onChange={(e) => setName(e.target.value)} />
          {role === "doctor" && (
            <div className="grid grid-cols-2 gap-2">
              <input className={field} maxLength={40} placeholder="Registration number" aria-label="Registration number" value={reg} onChange={(e) => setReg(e.target.value)} />
              <input className={field} maxLength={80} placeholder="Medical council" aria-label="Medical council" value={council} onChange={(e) => setCouncil(e.target.value)} />
            </div>
          )}
          <details className="rounded-xl border border-dd-line px-3 py-2">
            <summary className="cursor-pointer text-[15px] font-semibold text-dd-text">{role === "doctor" ? "Corrections (optional)" : "Registration or corrections (optional)"}</summary>
            <div className="mt-2 space-y-2">
              {role !== "doctor" && (
                <div className="grid grid-cols-2 gap-2">
                  <input className={field} maxLength={40} placeholder="Registration number" aria-label="Registration number" value={reg} onChange={(e) => setReg(e.target.value)} />
                  <input className={field} maxLength={80} placeholder="Medical council" aria-label="Medical council" value={council} onChange={(e) => setCouncil(e.target.value)} />
                </div>
              )}
              <textarea className="w-full rounded-xl border border-dd-line p-3 text-[15px]" rows={2} maxLength={500} placeholder="Anything to correct? Timings, fee, address (optional)" aria-label="Anything to correct" value={corrections} onChange={(e) => setCorrections(e.target.value)} />
            </div>
          </details>
          <label className="flex gap-2 text-[15px] text-dd-text"><input type="checkbox" checked={wantsOneHms} onChange={(e) => setWantsOneHms(e.target.checked)} /> Tell me about 1HMS, so patients can book me instantly</label>
          {error && <p role="alert" className="text-[15px] text-[#7a2413]">{error}</p>}
          <button type="button" disabled={busy} onClick={start} className="h-[52px] w-full rounded-xl bg-dd-teal font-semibold text-white disabled:opacity-60">Send the code to the clinic</button>
        </>
      )}

      {step === "code" && (
        <>
          <p className="text-[15px] text-dd-text">We sent a 6-digit code on WhatsApp to the clinic&apos;s number {sentTo ? <b>{sentTo}</b> : null}. It works for 10 minutes.</p>
          <input className={`${field} tracking-[0.4em] text-center text-lg`} inputMode="numeric" maxLength={6} placeholder="••••••" aria-label="Code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
          <label className="flex gap-2 text-[15px] text-dd-text"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>Send patients&apos; appointment requests to this number on WhatsApp, so the clinic can confirm them with one tap.</span></label>
          {error && <p role="alert" className="text-[15px] text-[#7a2413]">{error}</p>}
          {note && <p role="status" className="text-[15px] text-dd-text">{note}</p>}
          <button type="button" disabled={busy} onClick={verify} className="h-[52px] w-full rounded-xl bg-dd-teal font-semibold text-white disabled:opacity-60">Confirm</button>
          <button type="button" disabled={busy} onClick={resend} className="text-[15px] font-semibold text-dd-text underline">Send a new code</button>
        </>
      )}

      {step === "done" && (
        <div role="status" className="space-y-3">
          <p className="flex gap-2 text-[15px] text-dd-ink"><BadgeCheck className="w-5 h-5 text-dd-teal shrink-0" />Thank you. Our team will check your registration and call the clinic once, usually within a working day.</p>
          <p className="text-[15px] text-dd-text">After that, “not yet claimed” comes off your page{corrections.trim() ? " and we make the corrections you sent" : ""}{wantsOneHms ? ", and we tell you how 1HMS lets patients book you instantly" : ""}.</p>
          <Link href={profileHref} className="inline-flex h-10 items-center rounded-[14px] border border-dd-line px-4 text-[15px] font-semibold text-dd-ink">Back to the profile</Link>
        </div>
      )}

      {step === "call" && (
        <div role="status" className="space-y-3">
          <p className="flex gap-2 text-[15px] text-dd-ink"><ShieldCheck className="w-5 h-5 text-dd-teal shrink-0" />We couldn&apos;t confirm this by WhatsApp. Our team will call the clinic to finish your claim, usually within a working day.</p>
          <Link href={profileHref} className="inline-flex h-10 items-center rounded-[14px] border border-dd-line px-4 text-[15px] font-semibold text-dd-ink">Back to the profile</Link>
        </div>
      )}
    </section>
  );
}
