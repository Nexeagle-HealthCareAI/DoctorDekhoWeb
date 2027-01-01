"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { getDirectionsUrl } from "@/data/patient";
import { useCreateAppointment, useDoctorAvailability } from "@/lib/api/hooks";
import { reportEngagement } from "@/lib/pwaInstall";
import { usePatientAuth } from "@/hooks/usePatientAuth";
import { usePatientProfile } from "@/hooks/usePatientProfile";
import { useFamilyMembers } from "@/hooks/useFamilyMembers";
import { getBookFor, setBookFor } from "@/lib/bookFor";
import { useGuestAppointments } from "@/hooks/useGuestAppointments";
import { trackEvent } from "@/lib/analytics";
import { useNavigation } from "@/components/navigation/NavigationProvider";
import { joinAddress } from "@/lib/navigation";
import { toDialablePhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/I18nContext";
import type { TranslationKey } from "@/lib/i18n/dictionaries/en";
import type { Locale } from "@/lib/i18n/types";
import { indiaDate, TIME_WINDOWS, windowsFor, type WindowId } from "@/lib/visit/timeWindows";
import { useKindOfDoctor } from "../kindOfDoctor";
import { useBooking } from "./BookingContext";

type Sex = "Male" | "Female" | "Other";
type AgeUnit = "Y" | "M" | "D";
const SEXES: { id: Sex; labelKey: TranslationKey }[] = [
  { id: "Female", labelKey: "booking.sexFemale" }, { id: "Male", labelKey: "booking.sexMale" }, { id: "Other", labelKey: "booking.sexOther" },
];
// Offered when no family is saved; with a saved family, the people themselves are offered instead.
const RELATIVES: { id: string; labelKey: TranslationKey; sex?: Sex }[] = [
  { id: "Mother", labelKey: "who.mother", sex: "Female" }, { id: "Father", labelKey: "who.father", sex: "Male" }, { id: "Child", labelKey: "who.child" },
];

// Hinglish is read in Latin script, so it keeps English weekday and month names.
const DATE_LOCALE: Record<Locale, string> = { en: "en-IN", hi: "hi-IN", bn: "bn-IN", hinglish: "en-IN" };

function useDays() {
  const { t, locale } = useTranslation();
  return useMemo(
    () => [0, 1, 2, 3, 4, 5, 6].map((offset) => {
      const key = indiaDate(offset);
      const show = (o: Intl.DateTimeFormatOptions) => new Date(`${key}T00:00:00Z`).toLocaleDateString(DATE_LOCALE[locale], { ...o, timeZone: "UTC" });
      return { key, label: offset === 0 ? t("booking.today") : offset === 1 ? t("booking.tomorrow") : show({ weekday: "long" }), sub: show({ day: "numeric", month: "short" }) };
    }),
    [t, locale]
  );
}

/** "Today, 3–6 pm"; empty until both are chosen. */
export function useVisitLabel(date: string, windowId: WindowId | ""): string {
  const days = useDays();
  const day = days.find((d) => d.key === date);
  const w = TIME_WINDOWS.find((x) => x.id === windowId);
  return day && w ? `${day.label}, ${w.time}` : "";
}

/** The booking form for the doctor and time in BookingContext: a time if none is chosen, the patient, then what happens next. */
export default function BookingPanel() {
  const { t } = useTranslation();
  const { pick, choose, close } = useBooking();
  const { openNavigation } = useNavigation();
  const kind = useKindOfDoctor();
  const days = useDays();
  const id = useId();

  const doctor = pick!.doctor;
  const { date, windowId } = pick!;
  const [day, setDay] = useState(date);
  const [sent, setSent] = useState<{ reference: string; when: string } | null>(null);
  const when = useVisitLabel(date, windowId);
  const step = sent ? "done" : when ? "details" : "visit";

  // Booking funnel for the CMS Insights tab: one event per step reached.
  useEffect(() => {
    trackEvent("booking_step_reached", { doctorId: doctor.id, specialtyId: doctor.specialtyId, metadata: { step } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, doctor.id]);

  // "Me", a saved family member's id, one of RELATIVES, or "Someone else".
  const [who, setWho] = useState<string>(() => getBookFor()?.id ?? "Me");
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  // Never preselected for "Me": a wrong sex on a hospital record is worse than one more tap.
  const [sex, setSex] = useState<Sex | "">("");
  const [unit, setUnit] = useState<AgeUnit>("Y");
  const [phone, setPhone] = useState("");

  // Signed in: the patient's own details and saved family fill the form, until something is typed over them.
  const { isLoggedIn, mobile } = usePatientAuth();
  const me = usePatientProfile(isLoggedIn).data;
  const { members } = useFamilyMembers(isLoggedIn);
  const typed = useRef(false);
  const member = members.find((m) => m.memberId === who);
  const saved = member ?? (who === "Me" && isLoggedIn ? me : undefined);
  useEffect(() => {
    if (typed.current || !saved) return;
    setName(saved.fullName ?? "");
    setAge(saved.age != null ? String(saved.age) : "");
    setUnit((saved.ageUnit as AgeUnit) || "Y");
    setSex((saved.sex as Sex) || "");
  }, [saved]);
  useEffect(() => {
    if (mobile) setPhone((p) => p || mobile);
  }, [mobile]);

  function chooseWho(next: string, presetSex: Sex | "" = "") {
    const from = who;
    setWho(next);
    setErrors({});
    // Details that came from a saved person go when another person is chosen; details typed by hand for a new person stay.
    if (!typed.current || members.some((m) => m.memberId === next || m.memberId === from)) {
      setName(""); setAge(""); setUnit("Y");
      typed.current = false;
    }
    setSex(presetSex);
  }
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);

  const availability = useDoctorAvailability(doctor.id, step === "visit" && day ? day : undefined);
  const createAppointment = useCreateAppointment();
  const { addAppointment } = useGuestAppointments();
  const hospitalPhone = toDialablePhone(doctor.hospitalPhone);
  const fee = doctor.discountedFee ?? doctor.fee;
  const place = [doctor.address, doctor.city].filter(Boolean).join(", ");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const wrong: Record<string, string> = {};
    if (!name.trim()) wrong.name = t("booking.errorNameRequired");
    if (!/^\d{1,3}$/.test(age) || +age <= 0 || +age > 120 || (unit === "D" && +age > 60)) wrong.age = t("booking.errorAgeRequired");
    if (!sex) wrong.sex = t("booking.errorSexRequired");
    if (!/^[6-9]\d{9}$/.test(phone)) wrong.phone = t("booking.errorMobileRequired");
    setErrors(wrong);
    const first = ["name", "age", "sex", "phone"].find((k) => wrong[k]);
    if (first) return document.getElementById(`${id}-${first}`)?.focus();
    // The time can pass while the form is open; the hospital must not get a request for a time already gone.
    const w = windowsFor(date).find((x) => x.id === windowId);
    if (!w) return choose(doctor);

    setSubmitting(true);
    setFailed(false);
    try {
      const res = await createAppointment.mutateAsync({
        doctorId: doctor.id,
        patient: { fullName: name.trim(), mobile: phone, age: +age, sex, ageUnit: unit === "Y" ? "years" : unit },
        preferredDate: date,
        reason: [`Preferred window: ${w.name} (${w.time})`, who !== "Me" && `Booked by family, for: ${member?.relation ?? (/^[A-Z][a-z ]+$/.test(who) ? who : "family")}`].filter(Boolean).join(" | "),
        referrerUrl: document.referrer || undefined,
      });
      // No reference means the hospital's system did not record it, so the patient must not be told it was sent.
      if (!res.reference) throw new Error("No booking reference returned");
      addAppointment(res.reference, phone);
      reportEngagement("booking_success");
      setBookFor(null);
      setSent({ reference: res.reference, when });
    } catch {
      setFailed(true);
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    const save = [`${doctor.name}, ${kind(doctor)}`, doctor.hospitalName, place, sent.when, `${t("booking.rowPatient")}: ${name}`, `${t("booking.reference")}: ${sent.reference}`].filter(Boolean).join("\n");
    return (
      <div className="flex flex-col gap-4" role="status">
        <div className="rounded-2xl border-2 border-dd-teal bg-white px-5 py-[22px] text-center">
          <p className="font-display text-xl font-semibold">{t("booking.sentTitle")}</p>
          <p className="mt-2 text-[17px] font-semibold">{sent.when}</p>
          <p className="mt-2.5 text-sm text-dd-text">{t("booking.sentBody", { hospital: doctor.hospitalName || t("booking.hospitalFallbackCap"), phone: `+91 ${phone}` })}</p>
        </div>
        <div className="divide-y divide-dd-line rounded-[14px] border border-dd-line bg-white px-4 py-1">
          <div className="py-3"><p className="font-bold">{doctor.name}</p><p className="text-sm text-dd-dim">{[kind(doctor), doctor.qualifications].filter(Boolean).join(", ")}</p></div>
          {(doctor.hospitalName || place) && <div className="py-3"><p className="font-semibold">{doctor.hospitalName}</p><p className="text-sm text-dd-dim">{place}</p></div>}
          <div className="flex justify-between gap-3 py-3"><span>{t("booking.forPatient", { name })}</span>{fee !== undefined && <span className="shrink-0 font-semibold">{t("booking.feeAtHospital", { fee })}</span>}</div>
          <p className="break-all py-3 text-sm text-dd-dim">{t("booking.reference")}: {sent.reference}</p>
        </div>
        <a href={`https://wa.me/?text=${encodeURIComponent(save)}`} target="_blank" rel="noopener noreferrer" className={PRIMARY}>{t("booking.saveOnWhatsapp")}</a>
        <div className="grid auto-cols-fr grid-flow-col gap-2.5">
          {getDirectionsUrl(doctor) && (
            <button type="button" className={OUTLINE} onClick={() => {
              const to = { name: doctor.hospitalName || doctor.name, latitude: doctor.latitude, longitude: doctor.longitude, address: joinAddress(doctor.address, doctor.city, doctor.state, doctor.pincode) };
              close();
              openNavigation(to);
            }}>{t("booking.showWay")}</button>
          )}
          {hospitalPhone && <a href={hospitalPhone.href} className={OUTLINE}>{t("card.call")}</a>}
        </div>
        {hospitalPhone && <p className="text-center text-sm text-dd-text">{t("booking.changeByPhone")}</p>}
      </div>
    );
  }

  if (step === "visit") {
    const known = availability.data && !availability.data.notConfigured;
    const windows = day ? windowsFor(day, known ? availability.data?.windows : []) : [];
    return (
      <div className="flex flex-col gap-3.5">
        <fieldset>
          <legend className={LABEL}>{t("booking.chooseDay")}</legend>
          <div className="grid grid-cols-3 gap-2">
            {days.map((d) => (
              <button key={d.key} type="button" aria-pressed={day === d.key} onClick={() => setDay(d.key)} className={cn(choice(day === d.key), "h-[52px] leading-tight")}>
                <span className="block text-inherit">{d.label}</span><span className="block text-xs font-medium text-inherit">{d.sub}</span>
              </button>
            ))}
          </div>
        </fieldset>
        {day && (
          <fieldset>
            <legend className={LABEL}>{t("booking.preferredTimeWindow")}</legend>
            {availability.isLoading ? (
              <p role="status" className="text-sm text-dd-dim">{t("booking.checkingAvailability")}</p>
            ) : availability.isError ? (
              <p role="alert" className="text-sm text-dd-text">
                {t("booking.errorCheckingAvailability")}{" "}
                <button type="button" onClick={() => availability.refetch()} className="py-2 font-semibold text-dd-teal underline underline-offset-[3px]">{t("booking.retry")}</button>
              </p>
            ) : (known && !availability.data?.isAvailable) || windows.length === 0 ? (
              <p role="status" className="text-sm text-dd-text">{t("booking.notAvailableDate")}. {t("booking.pickAnotherDay")}</p>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {windows.map((w) => <button key={w.id} type="button" onClick={() => choose(doctor, day, w.id)} className={cn(choice(false), "h-12")}>{w.time}</button>)}
              </div>
            )}
          </fieldset>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3.5">
      <fieldset>
        <legend className={LABEL}>{t("booking.who")}</legend>
        <div className={members.length > 0 ? "flex flex-wrap gap-2" : "grid grid-cols-4 gap-2"}>
          {[
            { id: "Me", label: t("who.me") },
            ...(members.length > 0
              ? [...members.map((m) => ({ id: m.memberId, label: m.firstName })), { id: "Someone else", label: t("who.other") }]
              : RELATIVES.map((r) => ({ id: r.id, label: t(r.labelKey), sex: r.sex }))),
          ].map((p: { id: string; label: string; sex?: Sex }) => (
            <button key={p.id} type="button" aria-pressed={who === p.id} onClick={() => chooseWho(p.id, p.sex)} className={cn(choice(who === p.id), "h-[46px]", members.length > 0 && "px-4")}>{p.label}</button>
          ))}
        </div>
      </fieldset>
      <Field id={`${id}-name`} label={t("booking.patientName")} error={errors.name}>
        {(a) => <input {...a} value={name} onChange={(e) => { typed.current = true; setName(e.target.value); }} autoComplete={who === "Me" ? "name" : "off"} className={input(errors.name)} />}
      </Field>
      <div className="grid grid-cols-[68px_minmax(0,1fr)] gap-2.5">
        <Field id={`${id}-age`} label={t("booking.age")} error={errors.age}>
          {(a) => <input {...a} value={age} onChange={(e) => { typed.current = true; setAge(e.target.value.replace(/\D/g, "").slice(0, 3)); }} inputMode="numeric" className={input(errors.age)} />}
        </Field>
        <fieldset aria-describedby={errors.sex ? `${id}-sex-error` : undefined}>
          <legend className={LABEL}>{t("booking.patientIs")}</legend>
          <div className="grid grid-cols-3 gap-2">
            {SEXES.map((s, i) => (
              <button key={s.id} id={i === 0 ? `${id}-sex` : undefined} type="button" aria-pressed={sex === s.id} onClick={() => { typed.current = true; setSex(s.id); }} className={cn(choice(sex === s.id, errors.sex), "h-[50px]")}>{t(s.labelKey)}</button>
            ))}
          </div>
          {errors.sex && <p id={`${id}-sex-error`} className={ERROR}>{errors.sex}</p>}
        </fieldset>
      </div>
      {/* A baby's age is asked in months or days; for everyone else years are assumed and nothing extra is shown. */}
      {(who === "Child" || unit !== "Y" || member?.relation === "Son" || member?.relation === "Daughter" || who === "Someone else") && (
        <fieldset>
          <legend className={LABEL}>{t("booking.ageIn")}</legend>
          <div className="grid grid-cols-3 gap-2">
            {([["Y", "family.years"], ["M", "family.months"], ["D", "family.days"]] as const).map(([u, key]) => (
              <button key={u} type="button" aria-pressed={unit === u} onClick={() => { typed.current = true; setUnit(u); }} className={cn(choice(unit === u), "h-11")}>{t(key)}</button>
            ))}
          </div>
        </fieldset>
      )}
      <Field id={`${id}-phone`} label={t("booking.phone")} error={errors.phone}>
        {(a) => (
          <input {...a} value={phone} type="tel" autoComplete="tel-national" inputMode="numeric" placeholder={t("booking.tenDigits")} className={input(errors.phone)}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "").slice(0, 10))} />
        )}
      </Field>
      {failed && <p role="alert" className="text-sm font-semibold text-[#a3301a]">{t("booking.errorSubmitFailed")}</p>}
      <button type="submit" disabled={submitting} className={cn(PRIMARY, "h-14 text-[17px] font-bold")}>{submitting ? t("booking.sending") : t("booking.sendRequest")}</button>
      <p className="text-center text-sm text-dd-text">{fee !== undefined ? t("booking.payFee", { fee }) : t("booking.payThere")}</p>
    </form>
  );
}

const LABEL = "mb-1.5 block text-sm font-semibold text-dd-ink";
const ERROR = "mt-1 text-sm font-semibold text-[#a3301a]";
const PRIMARY = "flex h-[52px] shrink-0 items-center justify-center rounded-xl bg-dd-teal px-4 font-semibold text-white disabled:opacity-60";
const OUTLINE = "flex h-[52px] items-center justify-center rounded-xl border-[1.5px] border-dd-teal bg-white px-3 font-semibold text-dd-deep";
const choice = (on: boolean, error?: string) =>
  cn("rounded-[10px] border-[1.5px] text-sm font-semibold", on ? "border-dd-teal bg-dd-teal text-white" : cn("bg-white text-dd-ink", error ? "border-[#a3301a]" : "border-dd-edge"));
const input = (error?: string) =>
  cn("h-[50px] w-full min-w-0 rounded-[10px] border-[1.5px] bg-white px-3 text-base font-medium text-dd-ink placeholder:font-normal placeholder:text-dd-dim focus:outline-none focus:ring-2 focus:ring-dd-teal", error ? "border-[#a3301a]" : "border-dd-edge");

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: (a: { id: string; "aria-invalid"?: boolean; "aria-describedby"?: string }) => React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={LABEL}>{label}</label>
      {children({ id, ...(error ? { "aria-invalid": true, "aria-describedby": `${id}-error` } : {}) })}
      {error && <p id={`${id}-error`} className={ERROR}>{error}</p>}
    </div>
  );
}
