"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, Globe, MapPin } from "lucide-react";
import { useTranslation } from "@/lib/i18n/I18nContext";

// The share kit for a doctor's Doctor Dekho page (/doctors/{slug}/share). Written in English and Hindi side by side
// rather than through the site's dictionary: the doctor's staff often set up the Google listing, in either language.

interface Props {
  name: string;
  profile: string;
  googleLink: string;
  badge: { en: { img: string; html: string }; hi: { img: string; html: string } };
}

function CopyRow({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* the text stays selectable */ }
  };
  return (
    <div className="mt-2 flex items-stretch gap-2">
      <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700" aria-label={label}>{value}</code>
      <button onClick={copy} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-brand-teal px-3 text-sm font-semibold text-white">
        {done ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {done ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

export default function ShareKitClient({ name, profile, googleLink, badge }: Props) {
  const { locale } = useTranslation();
  const [lang, setLang] = useState<"en" | "hi">(locale === "hi" ? "hi" : "en");
  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-2xl font-bold text-slate-900">{name} on Doctor Dekho</h1>
        <p className="mt-1 text-sm text-slate-600">Two small steps bring more patients to this page. <span lang="hi">दो छोटे काम, और ज़्यादा मरीज़ इस पेज तक पहुंचेंगे।</span></p>
        <a href={profile} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-teal">{profile.replace(/^https?:\/\//, "")} <ExternalLink className="h-3.5 w-3.5" /></a>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="flex items-center gap-2 font-semibold text-slate-900"><MapPin className="h-5 w-5 text-brand-teal" /> 1. Your Google listing <span lang="hi" className="font-normal text-slate-500">· आपकी Google लिस्टिंग</span></h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-700">
          <li>Open your listing in Google Maps or search your name on Google, signed in to the account that manages it. Tap <b>Edit profile</b>.</li>
          <li>Under <b>Contact</b>, paste this link as the <b>Appointment link</b> (or as the <b>Website</b> if you have none).</li>
          <li>Save. Google may take a few days to show it.</li>
        </ol>
        <ol lang="hi" className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-600">
          <li>Google Maps में अपनी लिस्टिंग खोलें (जिस अकाउंट से वह चलती है, उसी से लॉगिन करें) और <b>Edit profile</b> दबाएं।</li>
          <li><b>Contact</b> में यह लिंक <b>Appointment link</b> में डालें (वेबसाइट न हो तो <b>Website</b> में)।</li>
          <li>Save करें। दिखने में कुछ दिन लग सकते हैं।</li>
        </ol>
        <CopyRow value={googleLink} label="Link for the Google listing" />
        <p className="mt-2 text-xs text-slate-500">No Google listing yet? Tell the Doctor Dekho team and we will help you make one. <span lang="hi">लिस्टिंग नहीं है? हमें बताएं, हम बनाने में मदद करेंगे।</span></p>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold text-slate-900"><Globe className="h-5 w-5 text-brand-teal" /> 2. A badge for your website <span lang="hi" className="font-normal text-slate-500">· वेबसाइट के लिए बैज</span></h2>
          <div className="inline-flex rounded-full bg-slate-100 p-0.5 text-xs font-semibold" role="group" aria-label="Badge language">
            {(["en", "hi"] as const).map((l) => (
              <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l} className={`rounded-full px-3 py-1 ${lang === l ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>{l === "en" ? "English" : "हिंदी"}</button>
            ))}
          </div>
        </div>
        <p className="mt-2 text-sm text-slate-700">Give this to whoever looks after your clinic&apos;s website. It shows the badge below and opens your Doctor Dekho page. <span lang="hi">इसे अपनी वेबसाइट बनाने वाले को दें।</span></p>
        {/* eslint-disable-next-line @next/next/no-img-element -- the badge itself, exactly as other sites will show it */}
        <img src={badge[lang].img} alt="Doctor Dekho badge" width={220} height={64} className="mt-3" />
        <CopyRow value={badge[lang].html} label="Badge code for a website" />
      </section>
    </div>
  );
}
