"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import AnalyticsTracker from "@/components/AnalyticsTracker";
import BrandMark from "@/components/patient/BrandMark";
import { kmText } from "@/components/patient/DoctorCard";
import DoctorLocationMap from "@/components/patient/DoctorLocationMap";
import DoctorPhoto from "@/components/patient/DoctorPhoto";
import DoctorViewTracker from "@/components/patient/DoctorViewTracker";
import LanguageToggle from "@/components/patient/LanguageToggle";
import { useNextTimes } from "@/components/patient/QuickTimes";
import ShareButton from "@/components/patient/ShareButton";
import { BookingProvider, useBooking } from "@/components/patient/booking/BookingContext";
import { useKindOfDoctor } from "@/components/patient/kindOfDoctor";
import { useDoctorViewed } from "@/components/patient/useDoctorViewed";
import { useNavigation } from "@/components/navigation/NavigationProvider";
import { CITIES, cityId, getDirectionsUrl, specialties, type Doctor } from "@/data/patient";
import { openConsentChoices } from "@/lib/analytics";
import type { DoctorArticle } from "@/lib/api/doctorPage";
import type { ReviewsResult } from "@/lib/api/hooks";
import { haversineDistance } from "@/lib/geo";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { usePatientPoint } from "@/lib/location/usePatientPoint";
import { joinAddress } from "@/lib/navigation";
import { toDialablePhone } from "@/lib/phone";
import type { FaqItem } from "@/lib/seo/doctorFaq";
import { focusAreaInfo } from "@/lib/seo/focusArea";
import { openVita } from "@/lib/vita/open";
import { BUSINESS_URL, SITE_URL, WHATSAPP_BUSINESS_NUMBER } from "@/lib/site";

// The doctor's own page: what Google, a WhatsApp message, the clinic poster and the website badge open. It belongs to
// the doctor, so no other doctor is shown on it. Everything on it comes from the doctor's record; a part with nothing
// to say is left out, never filled in.

interface Props {
  doctor: Doctor;
  canonicalSlug: string;
  faqs: FaqItem[];
  articles: { list: DoctorArticle[]; writerPath: string | null };
  /** The reviews the server already fetched, so the page agrees with its AggregateRating markup. */
  reviews?: ReviewsResult;
  /** Text applied for this page in the CMS. */
  cmsText?: ReactNode;
}

const WRAP = "mx-auto w-full max-w-[1160px] px-4 md:px-10";
const H2 = "mb-3.5 font-display text-[26px] font-bold leading-tight tracking-[-0.02em] text-dd-ink";
const TEXT_LINK = "inline-flex min-h-[44px] items-center font-semibold text-dd-teal underline underline-offset-[3px]";
const SHOWN_REVIEWS = 5;
const SHOWN_ARTICLES = 6;
const slugOf = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/** "MBBS, MS (Surgery, Gold Medal)" in its parts; a comma inside brackets does not split. */
export const degrees = (q: string) => q.split(/,(?![^(]*\))/).map((x) => x.trim()).filter(Boolean);

const waLink = (text: string) => `https://wa.me/${WHATSAPP_BUSINESS_NUMBER}?text=${encodeURIComponent(text)}`;

export default function DoctorOwnPage(props: Props) {
  return <BookingProvider aside={false}><OwnPage {...props} /></BookingProvider>;
}

function OwnPage({ doctor, canonicalSlug, faqs, articles, reviews, cmsText }: Props) {
  const { t, locale } = useTranslation();
  const { choose } = useBooking();
  const { openNavigation } = useNavigation();
  const kind = useKindOfDoctor();
  const { point } = usePatientPoint();
  const [next] = useNextTimes(doctor);
  useDoctorViewed(doctor);

  const name = doctor.name;
  const city = doctor.state ? cityId(doctor.city, doctor.state) : undefined;
  const cityHasPages = city !== undefined && CITIES.some((c) => c.id === city);
  const specialtyHref = cityHasPages && specialties.some((s) => s.id === doctor.specialtyId) ? `/specialties/${doctor.specialtyId}/${city}` : null;
  const fee = doctor.discountedFee ?? doctor.fee;
  const hospital = doctor.hospitalName || doctor.clinic;
  const address = joinAddress(doctor.address, doctor.city, doctor.state, doctor.pincode);
  const phone = toDialablePhone(doctor.hospitalPhone);
  const hasPin = doctor.latitude != null && doctor.longitude != null;
  const km = point && hasPin ? kmText(haversineDistance(point.lat, point.lon, doctor.latitude!, doctor.longitude!)) : null;
  const wrote = articles.list.filter((a) => a.wrote);
  const written = (reviews?.reviews ?? []).filter((r) => r.comment?.trim()).slice(0, SHOWN_REVIEWS);
  const treats = Array.from(new Set(doctor.focusAreas.filter(Boolean)));
  const trained = degrees(doctor.qualifications ?? "");
  const place = t("own.kindIn", { kind: kind(doctor), city: doctor.city });

  const facts = [
    doctor.rating !== undefined && doctor.reviewCount
      ? { value: t("own.ofFive", { rating: doctor.rating.toFixed(1) }), label: t(doctor.reviewCount === 1 ? "own.fromOne" : "own.fromPatients", { n: doctor.reviewCount }) }
      : { value: t("own.new"), label: t("own.noRatings") },
    doctor.experienceYears > 0 && { value: t("card.years", { n: doctor.experienceYears }), label: t("own.inPractice") },
    km ? { value: `${km} km`, label: t("card.fromYou") } : fee !== undefined && { value: `₹${fee}`, label: t("card.payAtHospital") },
    wrote.length > 0 && { value: t(wrote.length === 1 ? "own.articleOne" : "own.articles", { n: wrote.length }), label: t("own.forPatients") },
  ].filter((f): f is { value: string; label: string } => Boolean(f));

  const line = [
    doctor.qualifications,
    doctor.experienceYears > 0 && t("own.yearsInPractice", { n: doctor.experienceYears }),
  ].filter(Boolean).join(". ");
  const visited = (iso: string) => new Date(iso).toLocaleDateString(locale === "hi" ? "hi-IN" : locale === "bn" ? "bn-IN" : "en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

  return (
    <div className="flex min-h-screen flex-col bg-white font-sans text-base leading-normal text-dd-ink">
      <AnalyticsTracker title={`${name} — ${doctor.specialty} | NexEagle Doctor Dekho`} />
      <DoctorViewTracker doctorId={doctor.id} />

      <div className={`${WRAP} flex min-h-[60px] items-center justify-between gap-2`}>
        <Link href="/" aria-label="Doctor Dekho by NexEagle"><BrandMark /></Link>
        <div className="flex items-center gap-1">
          <LanguageToggle />
          <ShareButton label={t("own.share")} className="!h-11 !px-3 !text-sm md:!px-4" title={t("shareButton.bookAppointmentTitle", { name })}
            text={t("shareButton.shareText", { name, specialty: doctor.specialty, city: doctor.city })} url={`${SITE_URL}/doctors/${canonicalSlug}`} />
        </div>
      </div>

      <header className="bg-dd-tint">
        <div className={`${WRAP} flex flex-wrap items-end gap-x-12`}>
          <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-3.5 py-7 md:py-[52px]">
            <div>
              <h1 className="font-display text-[40px] font-bold leading-[1.08] tracking-[-0.02em] text-dd-ink [overflow-wrap:anywhere] md:text-[60px]">{name}</h1>
              <p className="mt-2 text-xl font-semibold text-dd-teal">{specialtyHref ? <Link href={specialtyHref} className="text-inherit hover:underline">{place}</Link> : place}</p>
            </div>
            <p className="text-dd-text">
              {line && `${line}. `}
              {doctor.verified && <Link href="/about#verification" className="text-inherit hover:underline">{t("profile.checked")}.</Link>}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
              <button type="button" onClick={() => (next ? choose(doctor, next.date, next.id) : choose(doctor))} className="h-[52px] rounded-xl bg-dd-teal px-6 font-bold text-white">
                {fee !== undefined ? t("own.bookFee", { fee }) : t("own.book")}
              </button>
              <a href={waLink(`Hi, I want to book ${name}${doctor.city ? ` in ${doctor.city}` : ""}.`)} target="_blank" rel="noopener noreferrer"
                className="flex h-[52px] items-center rounded-xl border-[1.5px] border-dd-teal bg-white px-4 font-semibold text-dd-ink">{t("own.whatsapp")}</a>
            </div>
            {next && <p className="font-semibold text-dd-ink">{t("own.nextFree", { when: `${next.day}, ${next.time}` })}</p>}
          </div>
          <DoctorPhoto photo={doctor.photo} name={name} initials={doctor.initials} gradient="" size={440}
            imageClassName="mx-auto h-[300px] w-[300px] rounded-t-[20px] object-cover object-top md:mx-0 md:h-[330px] md:w-[300px] lg:h-[440px] lg:w-[400px]"
            fallbackClassName="mx-auto flex h-[160px] w-[160px] items-center justify-center self-center rounded-[20px] bg-white font-display text-6xl font-bold text-dd-teal max-md:mb-7 md:mx-0 md:h-[220px] md:w-[220px] md:text-7xl lg:h-[260px] lg:w-[260px] lg:text-8xl" />
        </div>
      </header>

      <div className="border-b border-dd-line">
        <dl className={`${WRAP} grid grid-cols-2 gap-3.5 py-[18px] md:auto-cols-fr md:grid-flow-col md:grid-cols-none`}>
          {facts.map((f) => (
            <div key={f.label} className="flex flex-col-reverse justify-end">
              <dt className="text-sm text-dd-dim">{f.label}</dt>
              <dd className="text-[22px] font-bold leading-normal">{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <main className={`${WRAP} flex flex-1 flex-col gap-11 py-9`}>
        <section className="grid gap-x-14 gap-y-9 md:grid-cols-2">
          <div>
            <h2 className={H2}>{t("own.about", { name })}</h2>
            <p className="whitespace-pre-line text-dd-text">{doctor.about || t("own.aboutPlain", { name, place: [hospital, doctor.city].filter(Boolean).join(", ") })}</p>
            {doctor.languages.length > 0 && <p className="mt-2 text-dd-text">{t("profile.speaks")}: {doctor.languages.join(", ")}</p>}
          </div>
          {trained.length > 0 && (
            <div>
              <h2 className={H2}>{t("own.training")}</h2>
              <ul className="flex flex-col gap-3.5">{trained.map((d) => <li key={d} className="font-bold">{d}</li>)}</ul>
            </div>
          )}
        </section>

        {treats.length > 0 && (
          <section>
            <h2 className={H2}>{t("own.comeFor", { name })}</h2>
            <ul className="grid grid-cols-2 gap-x-7 md:grid-cols-[repeat(auto-fill,minmax(160px,1fr))]">
              {treats.map((x) => (
                <li key={x} className="flex min-h-[48px] items-center border-t border-dd-line py-2 font-semibold">
                  {cityHasPages && slugOf(x) ? <Link href={`/conditions/${slugOf(x)}/${city}`} className="flex min-h-[44px] items-center text-dd-ink hover:text-dd-teal">{focusAreaInfo(x).label}</Link> : focusAreaInfo(x).label}
                </li>
              ))}
            </ul>
          </section>
        )}

        {articles.list.length > 0 && (
          <section>
            <h2 className={H2}>{t(wrote.length > 0 ? "own.explains" : "own.checkedBy", { name })}</h2>
            <ul className="grid gap-3.5 md:grid-cols-3">
              {articles.list.slice(0, SHOWN_ARTICLES).map((a) => (
                <li key={a.slug}>
                  <Link href={a.path} className="flex h-full flex-col gap-1.5 rounded-[14px] border border-dd-line bg-white p-4 hover:border-dd-teal">
                    <span className="text-[13px] font-semibold text-dd-teal">{t("own.articleMinutes", { n: a.minutes })}</span>
                    <span className="text-[17px] font-bold leading-[1.35] text-dd-ink">{a.title}</span>
                    {wrote.length > 0 && !a.wrote && <span className="text-sm text-dd-dim">{t("own.checkedThis")}</span>}
                  </Link>
                </li>
              ))}
            </ul>
            {articles.writerPath && <Link href={articles.writerPath} className={`${TEXT_LINK} mt-2`}>{t("own.allArticles")}</Link>}
          </section>
        )}

        <section className="grid gap-x-14 gap-y-9 md:grid-cols-2">
          {(hospital || address) && (
            <div>
              <h2 className={H2}>{t("own.where", { name })}</h2>
              {hasPin && <DoctorLocationMap latitude={doctor.latitude!} longitude={doctor.longitude!} label={hospital || name} address={address} />}
              <p className="mt-3">
                {doctor.hospitalName ? <Link href={`/hospitals/${slugOf(doctor.hospitalName)}`} className="font-bold text-dd-ink hover:underline">{hospital}</Link> : <strong>{hospital}</strong>}
                {address && <span className="block text-dd-text">{address}</span>}
              </p>
              <p className="flex flex-wrap gap-x-6">
                {getDirectionsUrl(doctor) && <button type="button" onClick={() => openNavigation({ name: hospital || name, latitude: doctor.latitude, longitude: doctor.longitude, address })} className={TEXT_LINK}>{t("doctorCard.directions")}</button>}
                {phone && <a href={phone.href} className={TEXT_LINK}>{t("card.call")}: {phone.display}</a>}
              </p>
            </div>
          )}
          <div>
            <h2 className={H2}>{t("profile.patientsSay")}</h2>
            {written.length > 0 ? (
              <ul className="flex flex-col gap-[18px]">
                {written.map((r) => (
                  <li key={r.reviewId} className="text-lg">
                    {r.comment}
                    <span className="block text-sm text-dd-dim">{r.isVisitVerified ? t("own.visitedIn", { when: visited(r.createdAt) }) : `${t("profile.patient")}, ${visited(r.createdAt)}`}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-dd-dim">{t("own.rateAfter")}</p>}
          </div>
        </section>

        {faqs.length > 0 && (
          <section>
            <h2 className={H2}>{t("own.questions", { name })}</h2>
            <dl>
              {faqs.map((f) => (
                <div key={f.q} className="border-t border-dd-line py-3.5">
                  <dt className="font-bold">{f.q}</dt>
                  <dd className="mt-[3px] text-dd-text">{f.a}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </main>

      {cmsText}

      <footer className="bg-dd-ink text-white">
        <div className={`${WRAP} flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-[26px]`}>
          <p className="max-w-[36em] text-inherit">{t("own.belongs", { name })}</p>
          <nav aria-label="Doctor Dekho" className="flex flex-wrap items-center gap-x-6 font-semibold">
            <Link href={`/doctors/${canonicalSlug}/share`} rel="nofollow" className="flex min-h-[44px] items-center text-inherit hover:underline">{t("own.isThisYou")}</Link>
            <button type="button" onClick={openVita} data-vita-peek="home" className="min-h-[44px] text-inherit hover:underline">{t("vita.askCta")}</button>
            <Link href="/my-page" rel="nofollow" className="flex min-h-[44px] items-center text-inherit hover:underline">{t("own.signIn")}</Link>
            <Link href="/join" className="flex min-h-[44px] items-center text-inherit hover:underline">{t("own.makeYours")}</Link>
          </nav>
          <p className="flex w-full flex-wrap gap-x-5 text-[13px] text-white/80">
            <a href={`${BUSINESS_URL}/privacy`} className="flex min-h-[44px] items-center text-inherit hover:underline">{t("footer.privacy")}</a>
            <a href={`${BUSINESS_URL}/terms`} className="flex min-h-[44px] items-center text-inherit hover:underline">{t("footer.terms")}</a>
            <button type="button" onClick={openConsentChoices} className="min-h-[44px] text-inherit hover:underline">{t("footer.trackingChoices")}</button>
          </p>
        </div>
      </footer>
    </div>
  );
}
