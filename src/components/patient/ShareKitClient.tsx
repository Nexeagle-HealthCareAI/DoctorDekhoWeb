"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import Link from "next/link";
import { useTranslation } from "@/lib/i18n/I18nContext";

// The share kit for a doctor's Doctor Dekho page (/doctors/{slug}/share). Written in English and Hindi side by side
// rather than through the site's dictionary: the doctor's staff often set up the Google listing, in either language.

interface Props {
  name: string;
  profile: string;
  /** The picture WhatsApp shows with the page; null for a doctor who has not joined yet. */
  card: string | null;
  poster: string | null;
  googleLink: string;
  badge: { en: { img: string; html: string }; hi: { img: string; html: string } };
}

/** The same picture from this site itself: shown and saved the same way on Dev and Prod, whatever the address in the link. */
const here = (url: string) => { const u = new URL(url); return u.pathname + u.search; };

const H = "font-sans text-base font-bold tracking-normal text-dd-ink";
const MAIN = "flex h-12 items-center justify-center rounded-xl bg-dd-teal px-4 font-semibold text-white";
const SECOND = "flex h-12 items-center justify-center rounded-xl border-[1.5px] border-dd-teal bg-white px-4 font-semibold text-dd-deep";

function CopyRow({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* the text stays selectable */ }
  };
  return (
    <div className="mt-2 flex items-stretch gap-2">
      <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-lg border border-dd-line bg-white px-3 py-2 text-xs text-dd-text" aria-label={label}>{value}</code>
      <button onClick={copy} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-dd-teal px-3 text-sm font-semibold text-white">
        {done ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {done ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

export default function ShareKitClient({ name, profile, card, poster, googleLink, badge }: Props) {
  const { locale } = useTranslation();
  const [lang, setLang] = useState<"en" | "hi">(locale === "hi" ? "hi" : "en");
  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-[22px] font-bold leading-tight tracking-[-0.02em] text-dd-ink md:text-[26px]">Share your page</h1>
        <p className="mt-1 text-sm text-dd-text">For {name} and the clinic. Each one brings patients straight to your own page. <span lang="hi">इनसे मरीज़ सीधे आपके अपने पेज पर पहुँचेंगे।</span></p>
        <a href={profile} className="mt-1 inline-flex min-h-[44px] items-center text-sm font-semibold text-dd-teal underline underline-offset-[3px] [overflow-wrap:anywhere]">{profile.replace(/^https?:\/\//, "")}</a>
      </header>

      {card && (
      <section className="rounded-[14px] border border-dd-line bg-white p-4">
        <h2 className={H}>1. Send it on WhatsApp <span lang="hi" className="font-normal text-dd-dim">· WhatsApp पर भेजें</span></h2>
        <p className="mt-1 text-sm text-dd-text">Patients see this card. A press on it opens your page. <span lang="hi">मरीज़ को यह कार्ड दिखेगा।</span></p>
        {/* eslint-disable-next-line @next/next/no-img-element -- the card itself, exactly as WhatsApp will show it */}
        <img src={here(card)} alt={`The WhatsApp card for ${name}`} width={1200} height={630} className="mt-3 h-auto w-full rounded-xl border border-dd-line bg-dd-tint" />
        <div className="mt-3 flex flex-wrap gap-2.5">
          <a href={`https://wa.me/?text=${encodeURIComponent(`${name}\n${profile}`)}`} target="_blank" rel="noopener noreferrer" className={MAIN}>Send on WhatsApp</a>
          <a href={here(card)} download={`${name}.png`} className={SECOND}>Save the picture</a>
        </div>
      </section>
      )}

      {poster && (
      <section className="rounded-[14px] border border-dd-line bg-white p-4">
        <h2 className={H}>2. A poster for the clinic wall <span lang="hi" className="font-normal text-dd-dim">· क्लिनिक के लिए पोस्टर</span></h2>
        <p className="mt-1 text-sm text-dd-text">One A4 sheet with your name, your photo and a QR code. Patients scan it and pick a time. <span lang="hi">मरीज़ स्कैन करके समय चुन सकते हैं।</span></p>
        <Link href={poster} className={`${SECOND} mt-3 w-fit`}>Open and print</Link>
      </section>
      )}

      <section className="rounded-[14px] border border-dd-line bg-white p-4">
        <h2 className="font-sans text-base font-bold tracking-normal text-dd-ink">{card ? "3" : "1"}. Your Google listing <span lang="hi" className="font-normal text-dd-dim">· आपकी Google लिस्टिंग</span></h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-dd-text">
          <li>Open your listing in Google Maps or search your name on Google, signed in to the account that manages it. Tap <b>Edit profile</b>.</li>
          <li>Under <b>Contact</b>, paste this link as the <b>Appointment link</b> (or as the <b>Website</b> if you have none).</li>
          <li>Save. Google may take a few days to show it.</li>
        </ol>
        <ol lang="hi" className="mt-2 list-decimal space-y-1 pl-5 text-sm text-dd-text">
          <li>Google Maps में अपनी लिस्टिंग खोलें (जिस अकाउंट से वह चलती है, उसी से लॉगिन करें) और <b>Edit profile</b> दबाएं।</li>
          <li><b>Contact</b> में यह लिंक <b>Appointment link</b> में डालें (वेबसाइट न हो तो <b>Website</b> में)।</li>
          <li>Save करें। दिखने में कुछ दिन लग सकते हैं।</li>
        </ol>
        <CopyRow value={googleLink} label="Link for the Google listing" />
        <p className="mt-2 text-xs text-dd-dim">No Google listing yet? Tell the Doctor Dekho team and we will help you make one. <span lang="hi">लिस्टिंग नहीं है? हमें बताएं, हम बनाने में मदद करेंगे।</span></p>
      </section>

      <section className="rounded-[14px] border border-dd-line bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-sans text-base font-bold tracking-normal text-dd-ink">{card ? "4" : "2"}. A badge for your website <span lang="hi" className="font-normal text-dd-dim">· वेबसाइट के लिए बैज</span></h2>
          <div className="inline-flex rounded-full bg-dd-line p-0.5 text-xs font-semibold" role="group" aria-label="Badge language">
            {(["en", "hi"] as const).map((l) => (
              <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l} className={`rounded-full px-3 py-1 ${lang === l ? "bg-white text-dd-ink shadow-sm" : "text-dd-dim"}`}>{l === "en" ? "English" : "हिंदी"}</button>
            ))}
          </div>
        </div>
        <p className="mt-2 text-sm text-dd-text">Give this to whoever looks after your clinic&apos;s website. It shows the badge below and opens your Doctor Dekho page. <span lang="hi">इसे अपनी वेबसाइट बनाने वाले को दें।</span></p>
        {/* eslint-disable-next-line @next/next/no-img-element -- the badge itself, exactly as other sites will show it */}
        <img src={here(badge[lang].img)} alt="Doctor Dekho badge" width={220} height={64} className="mt-3" />
        <CopyRow value={badge[lang].html} label="Badge code for a website" />
      </section>
    </div>
  );
}
