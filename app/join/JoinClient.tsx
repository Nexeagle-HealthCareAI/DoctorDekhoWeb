"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import AnalyticsTracker from "@/components/AnalyticsTracker";
import PatientFooter from "@/components/patient/PatientFooter";
import PatientTopBar from "@/components/patient/PatientTopBar";
import { EMPTY_JOIN, doctorName, joinMessage, joinProblems, type JoinForm } from "@/lib/join";
import { WHATSAPP_BUSINESS_NUMBER } from "@/lib/site";

const waLink = (text: string) => `https://wa.me/${WHATSAPP_BUSINESS_NUMBER}?text=${encodeURIComponent(text)}`;
const KINDS = ["General doctor", "Child doctor", "Women's doctor", "Bone doctor", "Kidney and urine doctor", "Heart doctor", "Skin doctor", "Eye doctor", "Ear, nose and throat doctor", "Dentist", "Surgeon"];
const H1 = "font-display text-[26px] font-bold leading-tight tracking-[-0.02em] text-dd-ink md:text-[30px]";
const PRIMARY = "flex h-[52px] w-full items-center justify-center rounded-xl bg-dd-teal px-5 font-bold text-white";
const SECOND = "flex h-[52px] w-full items-center justify-center rounded-xl border-[1.5px] border-dd-teal bg-white px-5 font-semibold text-dd-deep";
const INPUT = "w-full rounded-xl border-[1.5px] bg-white px-3.5 text-base text-dd-ink placeholder:text-dd-dim focus:outline-none focus:ring-2 focus:ring-dd-teal";

/** Three short steps, then the page as patients will see it. The details leave only in the doctor's own WhatsApp message (see lib/join.ts). */
export default function JoinClient() {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<JoinForm>(EMPTY_JOIN);
  const [photo, setPhoto] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [tried, setTried] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  const go = (n: number) => { moved.current = true; setTried(false); setStep(n); };
  const problems = joinProblems(step, form);
  const next = (e: React.FormEvent) => {
    e.preventDefault();
    if (Object.keys(problems).length === 0) return go(step + 1);
    setTried(true);
    document.getElementById(`join-${Object.keys(problems)[0]}`)?.focus();
  };

  // A data: address, because the site's own rules do not let a page show a blob: picture. The photo stays on this phone.
  const pick = (file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return setPhotoError("Choose a JPG or PNG photo.");
    const reader = new FileReader();
    reader.onload = () => { setPhoto(String(reader.result)); setPhotoError(""); };
    reader.onerror = () => setPhotoError("This photo could not be opened. Try another one.");
    reader.readAsDataURL(file);
  };

  const field = (k: keyof JoinForm, label: string, more: React.InputHTMLAttributes<HTMLInputElement> & { optional?: boolean } = {}) => {
    const { optional, ...rest } = more;
    const wrong = tried ? problems[k] : undefined;
    return (
      <div>
        <label htmlFor={`join-${k}`} className="mb-1.5 block font-semibold text-dd-ink">{label}{optional && <span className="font-normal text-dd-dim"> (you can leave this empty)</span>}</label>
        <input id={`join-${k}`} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} maxLength={120} aria-invalid={!!wrong} aria-describedby={wrong ? `join-${k}-wrong` : undefined}
          className={`${INPUT} h-[52px] ${wrong ? "border-[#b3361b]" : "border-dd-edge"}`} {...rest} />
        {wrong && <p id={`join-${k}-wrong`} className="mt-1 text-sm font-semibold text-[#7a2413]">{wrong}</p>}
      </div>
    );
  };

  const name = doctorName(form.name);
  const title = (text: string) => <h1 ref={heading} tabIndex={-1} className={`${H1} focus:outline-none`}>{text}</h1>;

  return (
    <div className="flex min-h-screen flex-col bg-dd-ground text-base leading-normal text-dd-ink">
      <AnalyticsTracker title="Make your own page | NexEagle Doctor Dekho" />
      <PatientTopBar showBackButton />
      <main className={`mx-auto w-full flex-1 px-4 py-6 md:py-9 ${step === 4 ? "max-w-[860px]" : "max-w-[560px]"}`}>
        {step < 4 && (
          <div role="img" aria-label={`Step ${step} of 3`} className="mb-5 grid grid-cols-3 gap-1.5">
            {[1, 2, 3].map((n) => <span key={n} className={`h-1.5 rounded-full ${n <= step ? "bg-dd-teal" : "bg-dd-line"}`} />)}
          </div>
        )}

        {step < 4 && (
          <form onSubmit={next} noValidate className="flex flex-col gap-4">
            {step === 1 && (
              <>
                <div>
                  {title("Your own page on Doctor Dekho")}
                  <p className="mt-2 text-dd-text">Patients find you by name, see when you sit, and ask for a visit. Fill in three short steps and see your page before you send anything.</p>
                  <p className="mt-1"><Link href="/my-page" className="inline-flex min-h-[44px] items-center font-semibold text-dd-teal underline underline-offset-[3px]">Already on Doctor Dekho? Sign in</Link></p>
                </div>
                {field("name", "Your name", { autoComplete: "name", placeholder: "Dr" })}
                <div className="grid gap-4 sm:grid-cols-2">
                  {field("registration", "Registration number")}
                  {field("council", "Medical council", { placeholder: "Bihar" })}
                </div>
                <p className="-mt-2 text-sm text-dd-dim">We check it with the medical council before your page goes live.</p>
                {field("kind", "What kind of doctor are you?", { list: "join-kinds", placeholder: "Child doctor" })}
                <datalist id="join-kinds">{KINDS.map((k) => <option key={k} value={k} />)}</datalist>
                <div className="grid gap-4 sm:grid-cols-2">
                  {field("degrees", "Degrees", { placeholder: "MBBS, MD" })}
                  {field("years", "Years in practice", { inputMode: "numeric", maxLength: 2 })}
                </div>
              </>
            )}
            {step === 2 && (
              <>
                {title("Where and when do you sit?")}
                {field("place", "Hospital or clinic")}
                {field("town", "Area and town", { placeholder: "Line Bazaar, Purnea" })}
                {field("hours", "Days and hours", { placeholder: "Monday to Saturday, 9 am to 3 pm" })}
                <div className="grid gap-4 sm:grid-cols-2">
                  {field("fee", "Your fee, ₹", { inputMode: "numeric", maxLength: 5 })}
                  {field("speaks", "You speak")}
                </div>
              </>
            )}
            {step === 3 && (
              <>
                <div>
                  {title("Your face and one line")}
                  <p className="mt-2 text-dd-text">A photo is the first thing patients look for.</p>
                </div>
                <div className="flex items-center gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {photo && <img src={photo} alt="Your photo" className="h-[108px] w-24 shrink-0 rounded-[10px] object-cover object-top" />}
                  <label className={`${SECOND} cursor-pointer focus-within:ring-2 focus-within:ring-dd-teal`}>
                    {photo ? "Change photo" : "Choose a photo"}
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
                  </label>
                </div>
                {photoError && <p role="alert" className="text-sm font-semibold text-[#7a2413]">{photoError}</p>}
                <div>
                  <label htmlFor="join-line" className="mb-1.5 block font-semibold text-dd-ink">One line to your patients <span className="font-normal text-dd-dim">(you can leave this empty)</span></label>
                  <textarea id="join-line" rows={3} maxLength={200} value={form.line} onChange={(e) => setForm({ ...form, line: e.target.value })} placeholder="Say it the way you would in your room" className={`${INPUT} border-dd-edge py-3`} />
                </div>
              </>
            )}
            <button type="submit" className={`${PRIMARY} mt-1`}>{step === 3 ? "See my page" : "Next"}</button>
            {step > 1 && <button type="button" onClick={() => go(step - 1)} className="h-11 font-semibold text-dd-teal underline underline-offset-[3px]">Back</button>}
          </form>
        )}

        {step === 4 && (
          <>
            {title("This is how patients will see you")}
            <section aria-label="Your page" className="mt-4 overflow-hidden rounded-[14px] border border-dd-line bg-white">
              <div className="flex flex-col bg-dd-tint px-5 pt-6 md:flex-row md:items-end md:justify-between md:gap-8 md:px-8 md:pt-9">
                <div className="min-w-0 pb-6 md:pb-9">
                  <p className="font-display text-[32px] font-bold leading-[1.1] tracking-[-0.02em] text-dd-ink [overflow-wrap:anywhere] md:text-[44px]">{name}</p>
                  <p className="mt-2 text-lg font-semibold text-dd-teal">{form.kind} in {form.town.split(",").pop()?.trim()}</p>
                  <p className="mt-2 text-dd-text">{form.degrees}{form.years.trim() && `. ${form.years.trim()} years in practice`}</p>
                  {form.line.trim() && <p className="mt-4 border-l-[3px] border-dd-teal pl-3.5 text-lg text-dd-ink">{form.line.trim()}</p>}
                </div>
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo} alt={name} className="mx-auto h-[240px] w-[220px] shrink-0 rounded-t-[20px] object-cover object-top md:mx-0 md:h-[300px] md:w-[260px]" />
                ) : <p className="mb-6 flex h-[140px] w-[140px] shrink-0 items-center justify-center rounded-[20px] bg-white p-4 text-center text-sm text-dd-dim">Your photo goes here</p>}
              </div>
              <dl className="grid gap-x-8 px-5 py-2 md:grid-cols-2 md:px-8 md:py-4">
                {[["Sits at", [form.place, form.town].map((x) => x.trim()).filter(Boolean).join(", ")], ["Days and hours", form.hours], ["Fee", form.fee.trim() && `₹${form.fee.trim()}, paid at the hospital`], ["Speaks", form.speaks]].filter(([, v]) => v && v.trim()).map(([k, v]) => (
                  <div key={k} className="border-b border-dd-line py-3 last:border-0 md:border-0"><dt className="text-sm text-dd-dim">{k}</dt><dd className="font-semibold text-dd-ink">{v}</dd></div>
                ))}
              </dl>
            </section>
            <div className="mx-auto mt-6 flex max-w-[560px] flex-col gap-2.5">
              <a href={waLink(joinMessage(form, !!photo))} target="_blank" rel="noopener noreferrer" className={PRIMARY}>Send my details on WhatsApp</a>
              <button type="button" onClick={() => go(1)} className={SECOND}>Change something</button>
              <p className="mt-1 text-dd-text">WhatsApp opens with your details written out. Press send{photo ? ", then send your photo in the same chat" : ""}. Our team checks your registration and then makes your page. Nothing you wrote is saved on this site.</p>
            </div>
          </>
        )}
      </main>
      <PatientFooter />
    </div>
  );
}
