"use client";

import { useEffect, useState } from "react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { usePatientAuth } from "@/hooks/usePatientAuth";
import { trackEvent } from "@/lib/analytics";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { cn } from "@/lib/utils";

const RESEND_COOLDOWN_SECONDS = 30;
const LINK = "min-h-[44px] font-semibold text-dd-teal underline underline-offset-[3px] disabled:text-dd-dim disabled:no-underline";

/** Log in or register with a code on WhatsApp: the number, then the six digits. Used by the login page and wherever a page needs a login first. */
export default function PhoneVerification({ onVerified }: { onVerified: () => void }) {
  const { t } = useTranslation();
  const { sendOtp, verifyOtp } = usePatientAuth();
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setInterval(() => setResendIn((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [resendIn]);

  // Once per mount, whichever page shows the form: the one place "Login Initiation Rate" is counted.
  useEffect(() => {
    trackEvent("login_initiated");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function send() {
    if (!/^[6-9]\d{9}$/.test(phone)) return setError(t("booking.errorMobileRequired"));
    setError(null);
    try {
      const res = await sendOtp.mutateAsync(phone);
      if (!res.success) return setError(res.message);
      trackEvent("otp_sent", { mobile: phone });
      setOtp("");
      setStep("otp");
      setResendIn(RESEND_COOLDOWN_SECONDS);
    } catch {
      setError(t("login.failed"));
    }
  }

  async function verify(value: string) {
    setOtp(value);
    if (value.length !== 6) return;
    setError(null);
    try {
      const res = await verifyOtp.mutateAsync({ mobile: phone, otp: value });
      if (res.success) {
        trackEvent("otp_verified", { mobile: phone });
        return onVerified();
      }
      trackEvent("otp_verify_failed", { mobile: phone });
      setError(res.message);
    } catch {
      setError(t("login.failed"));
    }
    setOtp("");
  }

  const busy = sendOtp.isPending || verifyOtp.isPending;

  if (step === "phone")
    return (
      <form noValidate onSubmit={(e) => { e.preventDefault(); void send(); }} className="flex w-full flex-col gap-3.5">
        <div>
          <label htmlFor="login-mobile" className="mb-1.5 block text-sm font-semibold text-dd-ink">{t("booking.phone")}</label>
          <input id="login-mobile" type="tel" inputMode="numeric" autoComplete="tel-national" value={phone} placeholder={t("booking.tenDigits")} aria-invalid={!!error} aria-describedby={error ? "login-error" : undefined}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "").slice(0, 10))}
            className={cn("h-[52px] w-full rounded-[10px] border-[1.5px] bg-white px-3 text-base font-medium text-dd-ink placeholder:font-normal placeholder:text-dd-dim focus:outline-none focus:ring-2 focus:ring-dd-teal", error ? "border-[#a3301a]" : "border-dd-edge")} />
          {error && <p id="login-error" role="alert" className="mt-1 text-sm font-semibold text-[#a3301a]">{error}</p>}
        </div>
        <button type="submit" disabled={busy} className="h-[52px] rounded-xl bg-dd-teal font-semibold text-white disabled:opacity-60">{busy ? t("booking.sending") : t("login.sendCode")}</button>
        <p className="text-sm text-dd-dim">{t("login.agree")}</p>
      </form>
    );

  return (
    <div className="flex w-full flex-col gap-3.5">
      <p className="text-dd-text">{t("login.sentTo", { phone: `+91 ${phone}` })}</p>
      <InputOTP maxLength={6} value={otp} onChange={(v) => void verify(v)} disabled={busy} autoFocus aria-label={t("login.code")}>
        <InputOTPGroup className="gap-2">
          {[0, 1, 2, 3, 4, 5].map((i) => <InputOTPSlot key={i} index={i} className="h-[52px] w-11 rounded-[10px] border-[1.5px] border-dd-edge bg-white text-lg font-bold text-dd-ink first:rounded-l-[10px] last:rounded-r-[10px]" />)}
        </InputOTPGroup>
      </InputOTP>
      {busy && <p role="status" className="text-sm text-dd-dim">{verifyOtp.isPending ? t("login.checking") : t("booking.sending")}</p>}
      {error && <p role="alert" className="text-sm font-semibold text-[#a3301a]">{error}</p>}
      <div className="flex flex-wrap justify-between gap-x-6 text-sm">
        <button type="button" className={LINK} onClick={() => { setStep("phone"); setError(null); }}>{t("login.changeNumber")}</button>
        <button type="button" className={LINK} disabled={resendIn > 0 || busy} onClick={() => void send()}>{resendIn > 0 ? t("login.resendIn", { s: resendIn }) : t("login.resend")}</button>
      </div>
    </div>
  );
}
