"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Mail, RefreshCw, ShieldCheck, Smartphone } from "lucide-react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { contributorApi } from "@/lib/contributor/client";
import { messageOf } from "@/lib/contributor/hooks";
import { COUNTRIES, DEFAULT_COUNTRY, cleanNational, displayMobile, toApiMobile } from "@/lib/contributor/phone";
import type { EnrolRole } from "@/lib/contributor/types";
import { cn } from "@/lib/utils";
import { card, primaryBtn } from "./ui";

const RESEND_SECONDS = 30;

interface Props {
  /** Set when the person came from an invitation link: the code only goes to the number it was sent to. */
  inviteToken?: string | null;
  /** The role chosen on the join page. */
  role?: EnrolRole | null;
  title?: string;
  /** Called after the code is accepted. `needsRegistration` is true for a number we have no profile for. */
  onVerified: (needsRegistration: boolean) => void;
}

export default function OtpStep({ inviteToken, role, title = "Confirm it is you", onVerified }: Props) {
  const [phase, setPhase] = useState<"mobile" | "code">("mobile");
  // WhatsApp by default. Email is offered to anyone who did not come from an invitation link (a link belongs to a WhatsApp number).
  const [channel, setChannel] = useState<"whatsapp" | "email">("whatsapp");
  const [email, setEmail] = useState("");
  const byEmail = channel === "email";
  const cleanEmail = email.trim().toLowerCase();
  const emailOk = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(cleanEmail);
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [mobile, setMobile] = useState("");
  const apiMobile = toApiMobile(country, mobile);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [demoCode, setDemoCode] = useState<string | null>(null);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setInterval(() => setResendIn((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [resendIn]);

  const send = async () => {
    if (byEmail && !emailOk) {
      setError("Enter a valid email address.");
      return;
    }
    if (!byEmail && !apiMobile) {
      setError(country.dial === "91" ? "Enter your 10-digit mobile number." : "Enter your WhatsApp number with the right country.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const r = byEmail ? await contributorApi.sendEmailOtp(cleanEmail) : await contributorApi.sendOtp(apiMobile!, inviteToken);
      setDemoCode(r.devCode ?? null);
      setCode("");
      setPhase("code");
      setResendIn(RESEND_SECONDS);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (value: string) => {
    setCode(value);
    if (value.length !== 6) return;
    setError(null);
    setBusy(true);
    try {
      const r = byEmail ? await contributorApi.verifyEmailOtp(cleanEmail, value, role) : await contributorApi.verifyOtp(apiMobile ?? mobile, value, { inviteToken, role });
      onVerified(r.needsRegistration);
    } catch (e) {
      setError(messageOf(e));
      setCode("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={cn(card, "p-6 sm:p-8 max-w-md w-full mx-auto")}>
      {phase === "mobile" ? (
        <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <div className="text-center space-y-2">
            <div className="w-12 h-12 bg-dd-tint rounded-full flex items-center justify-center mx-auto border border-dd-line">{byEmail ? <Mail className="w-6 h-6 text-dd-teal" aria-hidden="true" /> : <Smartphone className="w-6 h-6 text-dd-teal" aria-hidden="true" />}</div>
            <h2 className="text-xl font-display font-bold text-dd-ink">{title}</h2>
            <p className="text-sm text-dd-dim">{byEmail ? "We send a 6-digit code to your email. No mobile number is needed." : "We send a 6-digit code on WhatsApp to your mobile number."}</p>
          </div>
          {!inviteToken && (
            <div role="group" aria-label="Where to send the code" className="grid grid-cols-2 gap-1 bg-dd-ground rounded-xl p-1">
              {(["whatsapp", "email"] as const).map((c) => (
                <button key={c} type="button" aria-pressed={channel === c} onClick={() => { setChannel(c); setError(null); }}
                  className={cn("py-2 rounded-lg text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-dd-teal", channel === c ? "bg-white text-dd-ink" : "text-dd-text hover:text-dd-ink")}>
                  {c === "whatsapp" ? "WhatsApp" : "Email"}
                </button>
              ))}
            </div>
          )}
          {byEmail ? (
            <div className="space-y-1.5">
              <label htmlFor="otp-email" className="block text-sm font-bold text-dd-ink">Email address</label>
              <input
                id="otp-email" type="email" inputMode="email" autoComplete="email" autoFocus value={email} maxLength={200}
                onChange={(e) => setEmail(e.target.value)} placeholder="you@example.org" aria-invalid={!!error}
                className={cn("w-full px-4 py-3.5 bg-dd-ground border rounded-xl font-medium focus:outline-none focus:ring-2 focus:ring-dd-teal", error ? "border-[#b3361b]" : "border-dd-line focus:border-dd-teal")}
              />
              {error && <p role="alert" className="text-xs font-medium text-[#a3341a]">{error}</p>}
              <p className="text-xs text-dd-dim">Updates about your profile and articles will come to this email. It is never shown to readers.</p>
            </div>
          ) : (
          <div className="space-y-1.5">
            <label htmlFor="otp-mobile" className="block text-sm font-bold text-dd-ink">WhatsApp number</label>
            <div className="flex gap-2">
              <select
                aria-label="Country" value={country.iso}
                onChange={(e) => { const c = COUNTRIES.find((x) => x.iso === e.target.value) ?? DEFAULT_COUNTRY; setCountry(c); setMobile((m) => cleanNational(c, m)); }}
                className="w-28 shrink-0 px-2 py-3.5 bg-dd-ground border border-dd-line rounded-xl font-medium focus:outline-none focus:border-dd-teal focus:ring-2 focus:ring-dd-teal"
              >
                {COUNTRIES.map((c) => <option key={c.iso} value={c.iso}>{c.iso} +{c.dial}</option>)}
              </select>
              <input
                id="otp-mobile" type="tel" inputMode="numeric" autoComplete="tel-national" autoFocus value={mobile}
                onChange={(e) => setMobile(cleanNational(country, e.target.value))}
                placeholder={country.dial === "91" ? "98765 43210" : "Your WhatsApp number"} aria-invalid={!!error}
                className={cn("min-w-0 flex-1 px-4 py-3.5 bg-dd-ground border rounded-xl font-medium focus:outline-none focus:ring-2 focus:ring-dd-teal", error ? "border-[#b3361b]" : "border-dd-line focus:border-dd-teal")}
              />
            </div>
            {error && <p role="alert" className="text-xs font-medium text-[#a3341a]">{error}</p>}
          </div>
          )}
          <button type="submit" disabled={busy || (byEmail ? !emailOk : !apiMobile)} className={cn(primaryBtn, "w-full py-3.5")}>
            {busy ? <RefreshCw className="w-4 h-4 animate-spin" aria-label="Sending" /> : <>{byEmail ? "Send code by email" : "Send code on WhatsApp"} <ArrowRight className="w-4 h-4" aria-hidden="true" /></>}
          </button>
        </form>
      ) : (
        <div className="space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 bg-dd-tint rounded-full flex items-center justify-center mx-auto border border-dd-line"><ShieldCheck className="w-6 h-6 text-dd-deep" aria-hidden="true" /></div>
            <h2 className="text-xl font-display font-bold text-dd-ink">Enter the code</h2>
            <p className="text-sm text-dd-dim">{byEmail ? "Sent by email to" : "Sent on WhatsApp to"} <b className="text-dd-text break-all">{byEmail ? cleanEmail : displayMobile(country, mobile)}</b>. It works for 10 minutes.{byEmail ? " Check your spam folder if you do not see it." : ""}</p>
          </div>
          {demoCode && <p className="text-center text-xs rounded-lg bg-[#fdf3e3] text-[#7a4a06] border border-[#ecd3a6] py-2">Test server only: your code is <b>{demoCode}</b></p>}
          <div className="flex justify-center">
            <InputOTP maxLength={6} value={code} onChange={verify} disabled={busy} autoFocus aria-label="6-digit code">
              <InputOTPGroup>{[0, 1, 2, 3, 4, 5].map((i) => <InputOTPSlot key={i} index={i} />)}</InputOTPGroup>
            </InputOTP>
          </div>
          {error && <p role="alert" className="text-center text-sm font-medium text-[#a3341a]">{error}</p>}
          <div className="flex items-center justify-between text-sm">
            <button type="button" className="font-semibold text-dd-dim hover:text-dd-teal" onClick={() => { setPhase("mobile"); setError(null); }}>{byEmail ? "Change email" : "Change number"}</button>
            {resendIn > 0 ? (
              <span className="text-dd-dim">Resend in {resendIn}s</span>
            ) : (
              <button type="button" disabled={busy} className="font-semibold text-dd-teal hover:underline" onClick={() => void send()}>Resend code</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
