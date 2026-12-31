"use client";

import { useState } from "react";
import { Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import { contributorApi } from "@/lib/contributor/client";
import { messageOf } from "@/lib/contributor/hooks";
import type { ContributorMe } from "@/lib/contributor/types";
import { card, input, primaryBtn, secondaryBtn } from "./ui";

const EMAIL = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;

/**
 * Lets a signed-in contributor add an email to sign in with, beside their WhatsApp number (or change the one they have).
 * The email is proven with a 6-digit code sent to it, the same code sign-in uses.
 */
export default function SignInEmailCard({ me }: { me: ContributorMe }) {
  const [current, setCurrent] = useState(me.loginEmailMasked ?? null);
  const [step, setStep] = useState<"closed" | "email" | "code">("closed");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const clean = email.trim().toLowerCase();

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try { await work(); } catch (e) { setError(messageOf(e)); } finally { setBusy(false); }
  };
  const send = () => {
    if (!EMAIL.test(clean)) return setError("Enter a valid email address.");
    void run(async () => {
      const r = await contributorApi.sendEmailOtp(clean);
      setDemoCode(r.devCode ?? null);
      setCode("");
      setStep("code");
    });
  };
  const confirm = () => {
    if (!/^\d{6}$/.test(code)) return setError("Enter the 6-digit code from the email.");
    void run(async () => {
      const updated = await contributorApi.addSignInEmail(clean, code);
      setCurrent(updated.loginEmailMasked ?? null);
      setStep("closed");
      setEmail("");
      toast.success("Email added. You can sign in with it from now on.");
    });
  };

  return (
    <section className={`${card} p-5 sm:p-6 mt-6 max-w-3xl`} aria-labelledby="signin-email">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-teal-50 border border-teal-100 flex items-center justify-center shrink-0"><Mail className="w-5 h-5 text-brand-teal" aria-hidden="true" /></div>
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <h2 id="signin-email" className="font-display text-lg font-bold text-slate-900">Sign-in email</h2>
            <p className="text-sm text-slate-600">
              {current ? <>You can sign in with <b className="text-slate-900 break-all">{current}</b>{me.signsInByEmail ? "." : " as well as your WhatsApp number."}</> : "Add an email so you can also sign in without your phone."} It is never shown to readers.
            </p>
          </div>

          {step === "closed" && <button type="button" className={secondaryBtn} onClick={() => { setStep("email"); setError(""); }}>{current ? "Change email" : "Add an email"}</button>}

          {step === "email" && (
            <form noValidate className="space-y-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
              <label htmlFor="signin-email-input" className="block text-sm font-bold text-slate-800">Email address</label>
              <input id="signin-email-input" type="email" inputMode="email" autoComplete="email" autoFocus maxLength={200} className={input} value={email} placeholder="you@example.org" onChange={(e) => setEmail(e.target.value)} />
              {error && <p role="alert" className="text-xs font-medium text-red-600">{error}</p>}
              <div className="flex gap-2">
                <button type="submit" className={primaryBtn} disabled={busy}>{busy ? <Loader2 className="w-4 h-4 animate-spin" aria-label="Sending" /> : "Send code"}</button>
                <button type="button" className={secondaryBtn} disabled={busy} onClick={() => setStep("closed")}>Cancel</button>
              </div>
            </form>
          )}

          {step === "code" && (
            <form noValidate className="space-y-2" onSubmit={(e) => { e.preventDefault(); confirm(); }}>
              <label htmlFor="signin-email-code" className="block text-sm font-bold text-slate-800">Code sent to <span className="break-all">{clean}</span></label>
              {demoCode && <p className="text-xs rounded-lg bg-amber-50 text-amber-800 border border-amber-200 px-3 py-2">Test server only: your code is <b>{demoCode}</b></p>}
              <input id="signin-email-code" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={6} className={`${input} tracking-[0.4em] max-w-[12rem]`} value={code} placeholder="000000" onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
              <p className="text-xs text-slate-500">It works for 10 minutes. Check your spam folder if you do not see it.</p>
              {error && <p role="alert" className="text-xs font-medium text-red-600">{error}</p>}
              <div className="flex gap-2">
                <button type="submit" className={primaryBtn} disabled={busy}>{busy ? <Loader2 className="w-4 h-4 animate-spin" aria-label="Checking" /> : "Confirm email"}</button>
                <button type="button" className={secondaryBtn} disabled={busy} onClick={() => { setStep("email"); setError(""); }}>Use another email</button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
