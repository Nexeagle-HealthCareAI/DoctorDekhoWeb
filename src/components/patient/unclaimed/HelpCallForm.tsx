"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, PhoneCall } from "lucide-react";
import PhoneVerification from "@/components/patient/PhoneVerification";
import { usePatientAuth } from "@/hooks/usePatientAuth";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { cn } from "@/lib/utils";
import { trackEvent } from "@/lib/analytics";

// "Call me back" (the health navigator, option 5): a Doctor Dekho helper calls to help choose a doctor and book. No medical advice;
// emergencies are told to call 108 first. When Vita hands over ("Talk to a person"), the patient's words come through sessionStorage,
// never the address bar, and they can change them before sending.

export const HELP_WORDS_KEY = "dd_help_words";
export const HELP_CONSENT = "I agree that a Doctor Dekho helper may call me and see what I wrote here.";

const CALL_BY = [
  { id: "within_hour", label: "Within 1 hour" },
  { id: "evening", label: "This evening" },
  { id: "tomorrow", label: "Tomorrow" },
] as const;

export default function HelpCallForm({ town, fromPage }: { town?: string; fromPage: "doctor_page" | "empty_search" | "list" | "vita" }) {
  const { isLoggedIn, isLoading, mobile, refetch } = usePatientAuth();
  const { locale } = useTranslation();
  const [words, setWords] = useState("");
  const [callBy, setCallBy] = useState<string>("within_hour");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ reference: string; callBy: string } | null>(null);

  useEffect(() => {
    try {
      const handed = sessionStorage.getItem(HELP_WORDS_KEY);
      if (handed) { setWords(handed.slice(0, 300)); sessionStorage.removeItem(HELP_WORDS_KEY); }
    } catch { /* storage blocked */ }
  }, []);

  const send = async () => {
    if (!agree) return setError("Please agree that a helper may call you.");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/public/help-calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ words: words.trim() || null, town: town ?? null, callBy, fromPage, consent: true, consentText: HELP_CONSENT,
          language: locale === "hi" || locale === "hinglish" ? locale : "en" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setError(data?.message ?? "Could not send. Please try again.");
      trackEvent("help_call_requested");
      setDone({ reference: data.reference, callBy: data.callBy });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-[28px] border border-dd-line bg-white p-5 space-y-4" aria-label="Call me back">
      <div>
        <span className="block text-sm font-bold text-dd-teal">CALL ME BACK</span>
        <h3 className="font-display text-lg font-bold text-dd-ink">A helper will call you</h3>
        <p className="text-[13px] text-dd-dim">Free. They help you choose a doctor and book. They don’t give medical advice.</p>
      </div>
      <div role="note" className="flex gap-2.5 items-center rounded-[14px] bg-rose-50 px-3 py-2.5 text-[13px] text-rose-900">
        <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
        <span>Chest pain, breathing trouble or heavy bleeding? Call <a className="font-bold underline" href="tel:108">108</a> now.</span>
      </div>
      {done ? (
        <p role="status" className="text-sm text-dd-text">Thank you. A helper will call {mobile ?? "you"} {done.callBy}. Your reference is <b>{done.reference}</b>.</p>
      ) : isLoading ? null : !isLoggedIn ? (
        <div className="space-y-2">
          <p className="text-sm text-dd-text">First, verify the number we should call.</p>
          <PhoneVerification onVerified={() => { void refetch(); }} />
        </div>
      ) : (
        <>
          <label className="block">
            <span className="block text-[12.5px] text-dd-dim mb-1">What it’s about (you can leave this empty)</span>
            <input className="w-full h-12 rounded-[14px] border border-dd-line px-3 text-[15px]" maxLength={300} value={words} onChange={(e) => setWords(e.target.value)} />
          </label>
          <fieldset>
            <legend className="text-sm font-bold text-dd-dim mb-2">WHEN SHOULD WE CALL?</legend>
            <div className="grid grid-cols-3 gap-2">
              {CALL_BY.map((c) => (
                <button key={c.id} type="button" aria-pressed={callBy === c.id} onClick={() => setCallBy(c.id)}
                  className={cn("h-10 rounded-[14px] border text-[13px] font-semibold", callBy === c.id ? "border-dd-teal bg-dd-tint text-dd-deep" : "border-dd-line text-dd-text")}>{c.label}</button>
              ))}
            </div>
          </fieldset>
          <label className="flex gap-2.5 items-start text-[13px] text-dd-text leading-relaxed">
            <input type="checkbox" className="mt-0.5 w-5 h-5 accent-dd-ink shrink-0" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            {HELP_CONSENT}
          </label>
          {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
          <button type="button" disabled={busy} onClick={send} className="w-full h-[52px] rounded-[14px] bg-dd-teal text-white font-bold text-[15px] flex items-center justify-center gap-2 disabled:opacity-60">
            <PhoneCall className="w-4 h-4" /> {busy ? "Sending…" : "Call me back"}
          </button>
          <p className="text-center text-[13px] text-dd-dim">9 am–7 pm. After 7 pm we call next morning.</p>
        </>
      )}
    </section>
  );
}
