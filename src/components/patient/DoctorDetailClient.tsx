"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { doctorLabelPlural } from "@/lib/seo/titles";
import { SITE_URL, WHATSAPP_BUSINESS_NUMBER } from "@/lib/site";
import DoctorPhoto from "@/components/patient/DoctorPhoto";
import AnalyticsTracker from "@/components/AnalyticsTracker";
import DoctorViewTracker from "@/components/patient/DoctorViewTracker";
import PatientTopBar from "@/components/patient/PatientTopBar";
import PatientFooter from "@/components/patient/PatientFooter";
import PatientHero from "@/components/patient/PatientHero";
import type { ReviewsResult } from "@/lib/api/hooks";
import DoctorCard, { kmText } from "@/components/patient/DoctorCard";
import DoctorFaqSection from "@/components/patient/DoctorFaqSection";
import type { FaqItem } from "@/lib/seo/doctorFaq";
import DoctorLocationMap from "@/components/patient/DoctorLocationMap";
import LocationButton from "@/components/patient/LocationSheet";
import QuickTimes from "@/components/patient/QuickTimes";
import ShareButton from "@/components/patient/ShareButton";
import { BookingAside, BookingProvider, useBooking } from "@/components/patient/booking/BookingContext";
import { useKindOfDoctor } from "@/components/patient/kindOfDoctor";
import { getDirectionsUrl, cityId, CITIES, specialties, doctorSlug, type Doctor } from "@/data/patient";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { useNavigation } from "@/components/navigation/NavigationProvider";
import { haversineDistance } from "@/lib/geo";
import { usePatientPoint } from "@/lib/location/usePatientPoint";
import { joinAddress } from "@/lib/navigation";
import { toDialablePhone } from "@/lib/phone";
import { trackEvent, recordLead } from "@/lib/analytics";

interface DoctorDetailClientProps {
  doctor: Doctor;
  similarDoctors: Doctor[];
  /** Questions and answers about this doctor, shown in full below the profile (the same list is the page's FAQPage markup). */
  faqs?: FaqItem[];
  canonicalSlug: string;
  /** The reviews the server already fetched for this doctor, so the page's own HTML shows them (and agrees with its AggregateRating markup). */
  initialReviews?: ReviewsResult;
  /** Text applied for this page in the CMS (intro, questions, Hindi intro, related links), rendered on the server and shown above the footer. */
  cmsText?: ReactNode;
}

const H2 = "mb-[3px] font-sans text-base font-bold leading-snug tracking-normal text-dd-ink";
const SHOWN_REVIEWS = 5;

export default function DoctorDetailClient(props: DoctorDetailClientProps) {
  return <BookingProvider><DoctorPage {...props} /></BookingProvider>;
}

function DoctorPage({ doctor, faqs = [], similarDoctors, canonicalSlug, initialReviews, cmsText }: DoctorDetailClientProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { choose } = useBooking();
  const { openNavigation } = useNavigation();
  const kind = useKindOfDoctor();
  const { point } = usePatientPoint();
  const [query, setQuery] = useState("");

  // "Search-to-View Rate" + "Specialty Demand" for the CMS Insights tab — this is the one place
  // that knows both doctorId and specialtyId together for a profile view (a plain WebsiteVisit
  // page-view row only has the URL path, not the specialty).
  useEffect(() => {
    trackEvent("doctor_profile_viewed", { doctorId: doctor.id, specialtyId: doctor.specialtyId });
    // Lead Generation (easyHMSWeb) -- a profile view is a "broader signal" lead per this
    // requirement's scope, attributed to the doctor's hospital. Guarded on hospitalId being
    // present (real API only, see the Doctor type's own comment).
    if (doctor.hospitalId) {
      recordLead({ hospitalId: doctor.hospitalId, doctorId: doctor.id, leadType: "DoctorProfileView" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doctor.id]);

  // "View all {specialty} in {city}" must resolve to a real /specialties/{specialty}/{city}
  // page or it 404s. That route validates specialty against the curated `specialties` list and
  // city against `CITIES` keyed by cityId(name, state) — never a bare lowercased city name,
  // since city names collide across states (see CITIES's own comment in data/patient.ts). Only
  // render the link when both resolve to a real, statically-generated page.
  const specialtyIsCanonical = specialties.some((s) => s.id === doctor.specialtyId);
  const doctorCityId = doctor.state ? cityId(doctor.city, doctor.state) : undefined;
  const cityIsCanonical = doctorCityId ? CITIES.some((c) => c.id === doctorCityId) : false;
  const viewAllHref =
    specialtyIsCanonical && cityIsCanonical ? `/specialties/${doctor.specialtyId}/${doctorCityId}` : null;

  const hasPin = doctor.latitude != null && doctor.longitude != null;
  const km = point && hasPin ? kmText(haversineDistance(point.lat, point.lon, doctor.latitude!, doctor.longitude!)) : null;
  const fee = doctor.discountedFee ?? doctor.fee;
  const phone = toDialablePhone(doctor.hospitalPhone);
  const hospital = doctor.hospitalName || doctor.clinic;
  const address = joinAddress(doctor.address, doctor.city, doctor.state, doctor.pincode);
  const reviews = initialReviews?.reviews ?? [];
  const written = reviews.filter((r) => r.comment?.trim()).slice(0, SHOWN_REVIEWS);
  const rated = doctor.rating !== undefined && doctor.reviewCount
    ? t(doctor.reviewCount === 1 ? "card.ratingOne" : "card.rating", { rating: doctor.rating.toFixed(1), n: doctor.reviewCount })
    : null;
  const facts = [
    fee !== undefined && { value: `₹${fee}`, label: t("card.payAtHospital") },
    doctor.experienceYears > 0 && { value: t("card.years", { n: doctor.experienceYears }), label: t("profile.experience") },
    km && { value: `${km} km`, label: t("card.fromYou") },
  ].filter((f): f is { value: string; label: string } => Boolean(f));
  const photo = "h-[117px] w-[104px] md:h-[148px] md:w-[132px] shrink-0 rounded-[14px]";

  return (
    <div className="flex min-h-screen flex-col bg-white font-sans text-[15px] leading-[1.4] text-dd-ink md:bg-dd-ground">
      <AnalyticsTracker title={`${doctor.name} — ${doctor.specialty} | NexEagle Doctor Dekho`} />
      <DoctorViewTracker doctorId={doctor.id} />
      <PatientTopBar showBackButton location />

      <main className="w-full flex-1 min-[1200px]:mx-auto min-[1200px]:grid min-[1200px]:max-w-[1360px] min-[1200px]:grid-cols-[290px_minmax(0,1fr)_340px] min-[1200px]:gap-7 min-[1200px]:px-8 min-[1200px]:pt-6">
        <div className="hidden md:block">
          <PatientHero main={false} query={query} onQueryChange={setQuery} onSearch={(q) => { if (q.trim()) router.push(`/?q=${encodeURIComponent(q.trim())}`); }}
            specialtyId="" onSpecialtyChange={(id) => router.push(`/?specialty=${id}`)} />
        </div>

        <div className="min-w-0 md:px-6 md:pt-2 min-[1200px]:p-0">
          <Link href="/" className="hidden h-11 w-fit items-center gap-1 font-semibold text-dd-teal md:flex">
            <ChevronLeft className="h-[18px] w-[18px]" aria-hidden="true" /> {t("doctorDetail.allDoctors")}
          </Link>
          <article className="flex flex-col gap-[18px] px-4 pb-5 pt-4 md:gap-5 md:rounded-2xl md:border md:border-dd-line md:bg-white md:p-5">
            <div className="flex items-center gap-4 md:gap-5">
              <DoctorPhoto photo={doctor.photo} name={doctor.name} initials={doctor.initials} gradient="" size={148}
                imageClassName={`${photo} bg-dd-tint object-cover object-top`}
                fallbackClassName={`${photo} flex items-center justify-center bg-dd-tint font-display text-3xl font-bold text-dd-ink`} />
              <div className="min-w-0 text-sm text-dd-dim md:text-[15px]">
                <h1 className="font-display text-[22px] font-bold leading-[1.2] tracking-[-0.02em] text-dd-ink md:text-[26px]">{doctor.name}</h1>
                <p className="mt-1 text-[15px] font-semibold text-dd-teal md:text-base">{kind(doctor)}</p>
                {doctor.qualifications && <p>{doctor.qualifications}</p>}
                {rated && <p>★ {rated}</p>}
                {doctor.verified && <p><Link href="/about#verification" className="hover:underline">{t("profile.checked")}</Link></p>}
              </div>
            </div>

            {facts.length > 0 && (
              <dl className="grid auto-cols-fr grid-flow-col divide-x divide-dd-line rounded-xl border border-dd-line py-3 text-center">
                {facts.map((f) => (
                  <div key={f.label} className="flex flex-col-reverse px-1">
                    <dt className="text-[13px] text-dd-dim">{f.label}</dt>
                    <dd className="text-lg font-bold leading-snug md:text-[19px]">{f.value}</dd>
                  </div>
                ))}
              </dl>
            )}

            <div id="book" className="hidden md:block">
              <div className="mb-2 flex items-center justify-between gap-3">
                <h2 className="font-sans text-base font-bold tracking-normal">{t("profile.pickTime")}</h2>
                <button type="button" onClick={() => choose(doctor)} className="-my-3 h-11 text-sm font-semibold text-dd-teal underline underline-offset-[3px]">{t("card.otherDays")}</button>
              </div>
              <QuickTimes doctor={doctor} tall />
            </div>

            {(hospital || address) && (
              <div>
                <div className="mb-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className={H2}>
                      {doctor.hospitalName ? <Link href={`/hospitals/${doctor.hospitalName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}`} className="hover:underline">{hospital}</Link> : hospital}
                    </h2>
                    <p className="text-dd-text">{address}</p>
                    {km && <p className="mt-0.5 font-semibold">{t("card.kmFromYou", { km })}</p>}
                  </div>
                  {getDirectionsUrl(doctor) && (
                    <button type="button" onClick={() => openNavigation({ name: hospital || doctor.name, latitude: doctor.latitude, longitude: doctor.longitude, address })}
                      className="h-11 shrink-0 rounded-[10px] border border-dd-edge bg-white px-3.5 text-sm font-semibold md:px-4">{t("doctorCard.directions")}</button>
                  )}
                </div>
                {hasPin && <DoctorLocationMap latitude={doctor.latitude!} longitude={doctor.longitude!} from={point} label={hospital || doctor.name} address={address} />}
                {km && <p className="mt-2 text-sm text-dd-dim">{t("profile.straightLine")} <LocationButton inline /></p>}
                {phone && <a href={phone.href} className="mt-1 inline-flex h-11 items-center font-semibold text-dd-teal underline underline-offset-[3px]">{t("card.call")}: {phone.display}</a>}
              </div>
            )}

            {doctor.about && <div><h2 className={H2}>{t("doctorDetail.about")}</h2><p className="text-dd-text">{doctor.about}</p></div>}
            <div className="grid gap-[18px] text-dd-text md:grid-cols-2 md:gap-x-6 md:gap-y-4">
              {doctor.focusAreas.length > 0 && <div><h2 className={H2}>{t("profile.treats")}</h2>{doctor.focusAreas.join(", ")}</div>}
              {doctor.languages.length > 0 && <div><h2 className={H2}>{t("profile.speaks")}</h2>{doctor.languages.join(", ")}</div>}
            </div>
            <div className="text-dd-text">
              <h2 className={H2}>{t("profile.patientsSay")}</h2>
              <p>{rated ? `★ ${rated}` : t("card.noRating")}</p>
              {written.length > 0 && (
                <ul className="mt-2 flex flex-col gap-3">
                  {written.map((r) => (
                    <li key={r.reviewId}>
                      <p>{r.comment}</p>
                      <p className="text-[13px] text-dd-dim">
                        {t(r.isVisitVerified ? "profile.visited" : "profile.patient")}, {new Date(r.createdAt).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <a href={`https://wa.me/${WHATSAPP_BUSINESS_NUMBER}?text=${encodeURIComponent(`Hi, I want to book ${doctor.name}${doctor.city ? ` in ${doctor.city}` : ""}.`)}`} target="_blank" rel="noopener noreferrer"
                className="flex h-12 items-center rounded-xl border-[1.5px] border-dd-teal bg-white px-4 font-semibold text-dd-deep">{t("booking.whatsappInstead")}</a>
              <ShareButton title={t("shareButton.bookAppointmentTitle", { name: doctor.name })} text={t("shareButton.shareText", { name: doctor.name, specialty: doctor.specialty, city: doctor.city })} url={`${SITE_URL}/doctors/${canonicalSlug}`} />
            </div>
          </article>

          <DoctorFaqSection doctorName={doctor.name} faqs={faqs} />

          {similarDoctors.length > 0 && (
            <section className="px-4 py-5 md:px-0">
              <h2 className="mb-3 font-display text-xl font-semibold leading-tight tracking-normal">
                {t("doctorDetail.similarIn", { specialty: doctorLabelPlural(doctor.specialtyId, doctor.specialty), city: doctor.city })}
              </h2>
              <div className="flex flex-col gap-2.5 md:gap-3">{similarDoctors.map((d) => <DoctorCard key={d.id} doctor={d} />)}</div>
              {viewAllHref && (
                <Link href={viewAllHref} className="mt-2 inline-flex min-h-[44px] items-center font-semibold text-dd-teal underline underline-offset-[3px]">
                  {t("doctorDetail.viewAllIn", { specialty: doctorLabelPlural(doctor.specialtyId, doctor.specialty), city: doctor.city })}
                </Link>
              )}
            </section>
          )}
          <p className="px-4 pb-8 text-sm text-dd-dim md:px-0">
            Are you {doctor.name} or their clinic?{" "}
            <Link href={`/doctors/${doctorSlug(doctor, doctor.city)}/share`} rel="nofollow" className="font-semibold text-dd-teal underline underline-offset-[3px]">Add this page to your Google listing and website</Link>
          </p>
        </div>
        <BookingAside />
      </main>

      {cmsText}
      <PatientFooter />

      {/* On a phone the times stay in reach at the bottom, where the menu is on other pages. */}
      <div className="h-[104px] md:hidden" aria-hidden="true" />
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-dd-line bg-white px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3 md:hidden">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-bold">{t("profile.pickTime")}</span>
          <button type="button" onClick={() => choose(doctor)} className="-my-3 h-11 font-semibold text-dd-teal underline underline-offset-[3px]">{t("card.otherDays")}</button>
        </div>
        <QuickTimes doctor={doctor} solid tall />
      </div>
    </div>
  );
}
