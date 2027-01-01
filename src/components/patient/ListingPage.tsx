"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import AnalyticsTracker from "@/components/AnalyticsTracker";
import BrandMark from "@/components/patient/BrandMark";
import DoctorCard from "@/components/patient/DoctorCard";
import LanguageToggle from "@/components/patient/LanguageToggle";
import LocationButton from "@/components/patient/LocationSheet";
import PatientFooter from "@/components/patient/PatientFooter";
import type { BreadcrumbEntry } from "@/components/patient/PageBreadcrumb";
import { BookingProvider, WhatsAppInstead } from "@/components/patient/booking/BookingContext";
import type { Doctor } from "@/data/patient";
import { useDoctors } from "@/lib/api/hooks";
import { haversineDistance } from "@/lib/geo";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { usePatientPoint } from "@/lib/location/usePatientPoint";
import type { RelatedLink } from "@/lib/seo/specialtyListing";

// The page somebody lands on from Google after searching "urologist in Purnea": what it is, one line that answers
// them, the doctors with their times, the questions people ask, and where to go next. The home page's problem picker is
// not here: they have already said what they need.

interface Props {
  crumbs: BreadcrumbEntry[];
  heading: string;
  /** One line about the doctors listed, from their records (see lib/seo/listing.ts). */
  summary: string;
  doctors: Doctor[];
  /** Shown when no doctor is listed here yet. */
  nearest?: { heading: string; doctors: Doctor[] };
  /** Doctors who have not joined yet, by request (see MoreDoctorsNearby). */
  more?: ReactNode;
  /** Questions and written text, each in its own box. */
  children?: ReactNode;
  /** Links beside the list on a wide screen, under it on a phone. */
  groups: { title: string; links: RelatedLink[] }[];
  /** The same page in the other language, when it has one. */
  language?: RelatedLink & { lang: string };
}

const AT_FIRST = 20;
const WRAP = "mx-auto w-full max-w-[1160px] px-4 md:px-10";

export default function ListingPage(props: Props) {
  return <BookingProvider aside={false}><Listing {...props} /></BookingProvider>;
}

function Listing({ crumbs, heading, summary, doctors, nearest, more, children, groups, language }: Props) {
  const { t, locale } = useTranslation();
  const { point } = usePatientPoint();
  const [all, setAll] = useState(false);
  // Who sits today is asked for now: this page is kept for a while on the server, and Google keeps it for longer.
  const live = useDoctors();
  const ids = new Set(doctors.map((d) => d.id));
  const today = (live.data?.doctors ?? []).filter((d) => ids.has(d.id) && d.isAvailableToday).length;

  const withKm = (d: Doctor): Doctor =>
    point && d.latitude != null && d.longitude != null ? { ...d, distanceKm: haversineDistance(point.lat, point.lon, d.latitude, d.longitude) } : d;
  const shown = (doctors.length > 0 ? doctors : nearest?.doctors ?? []).map(withKm);
  const links = groups.filter((g) => g.links.length > 0);

  return (
    <div className="flex min-h-screen flex-col bg-dd-ground font-sans text-base leading-normal text-dd-ink">
      <AnalyticsTracker title={`${heading} | NexEagle Doctor Dekho`} />
      <div className="border-b border-dd-line bg-white">
        <div className={`${WRAP} flex min-h-[60px] items-center justify-between gap-2`}>
          <Link href="/" aria-label="Doctor Dekho by NexEagle"><BrandMark /></Link>
          <div className="flex items-center gap-1">
            <LocationButton />
            {language ? (
              <a href={language.href} hrefLang={language.lang} lang={language.lang} className="flex h-11 items-center whitespace-nowrap rounded-xl border-[1.5px] border-dd-edge bg-white px-3 text-sm font-semibold text-dd-ink md:px-4">{language.label}</a>
            ) : <LanguageToggle />}
          </div>
        </div>
      </div>

      <main className={`${WRAP} flex flex-1 flex-col gap-6 py-6`}>
        <div>
          <nav aria-label="Breadcrumb">
            <ol className="mb-1 flex flex-wrap items-center gap-x-2 text-sm text-dd-dim">
              {crumbs.map((c, i) => (
                <li key={c.label} className="flex min-h-[32px] items-center gap-2 text-dd-dim">
                  {i > 0 && <span aria-hidden="true" className="text-dd-dim">›</span>}
                  {c.href ? <Link href={c.href} className="text-inherit hover:underline">{c.label}</Link> : <span aria-current={i === crumbs.length - 1 ? "page" : undefined} className="text-inherit">{c.label}</span>}
                </li>
              ))}
            </ol>
          </nav>
          <h1 className={`font-display text-[30px] font-bold text-dd-ink md:text-[42px] ${locale === "hi" ? "leading-[1.35] tracking-normal" : "leading-[1.15] tracking-[-0.02em]"}`}>{heading}</h1>
          <p className="mt-2.5 max-w-[42em] text-lg text-dd-ink">
            {summary}{today > 0 && ` ${t(doctors.length === 1 ? "listing.sitsToday" : today === 1 ? "listing.oneToday" : "listing.someToday", { n: today })}`}
          </p>
        </div>

        <div className="flex flex-col gap-7 lg:grid lg:grid-cols-[minmax(0,1fr)_260px] lg:items-start">
          <div className="flex min-w-0 flex-col gap-3">
            <p className="max-w-none rounded-[10px] bg-[#fdf0ec] px-3 py-[9px] text-[13px] text-[#7a2413] md:text-sm">{t("directory.urgent")} <a href="tel:112" className="whitespace-nowrap font-bold text-inherit">{t("directory.call112")}</a></p>
            {doctors.length === 0 && shown.length > 0 && nearest && <h2 className="mt-2 font-display text-xl font-semibold leading-tight tracking-normal text-dd-ink">{nearest.heading}</h2>}
            {shown.slice(0, all ? undefined : AT_FIRST).map((d) => <DoctorCard key={d.id} doctor={d} />)}
            {!all && shown.length > AT_FIRST && (
              <button type="button" onClick={() => setAll(true)} className="h-12 rounded-xl border-[1.5px] border-dd-teal bg-white font-semibold text-dd-deep">{t("listing.showAll", { n: shown.length })}</button>
            )}
            {shown.length === 0 && <WhatsAppInstead />}
            {more}
            {children}
          </div>
          {links.length > 0 && (
            <nav aria-label={t("listing.more")} className="grid gap-x-7 gap-y-[22px] sm:grid-cols-2 lg:grid-cols-1">
              {links.map((g) => (
                <div key={g.title}>
                  <h2 className="mb-1 font-sans text-[17px] font-bold leading-snug tracking-normal text-dd-ink">{g.title}</h2>
                  <ul>
                    {g.links.map((l) => (
                      <li key={l.href} className="border-t border-dd-line">
                        <Link href={l.href} className="flex min-h-[44px] items-center py-1.5 text-dd-teal underline underline-offset-[3px]">{l.label}</Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          )}
        </div>
      </main>
      <PatientFooter />
    </div>
  );
}
