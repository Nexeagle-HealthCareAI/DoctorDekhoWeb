"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import AnalyticsTracker from "@/components/AnalyticsTracker";
import PatientTopBar from "@/components/patient/PatientTopBar";
import PatientHero from "@/components/patient/PatientHero";
import DoctorDirectory from "@/components/patient/DoctorDirectory";
import PatientFooter from "@/components/patient/PatientFooter";
import { BookingAside, BookingProvider, WhatsAppInstead } from "@/components/patient/booking/BookingContext";
import { CITIES, resolveCity, specialties, type CityOption, type Doctor } from "@/data/patient";
import { useDoctors } from "@/lib/api/hooks";
import { useSharedLocation } from "@/lib/location/store";
import { usePatientPoint } from "@/lib/location/usePatientPoint";
import { getBookFor, setBookFor, type BookFor } from "@/lib/bookFor";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { cn } from "@/lib/utils";

interface HomeClientProps {
  initialSpecialtyId?: string;
  initialCityId?: string;
  initialArea?: string;
  initialQuery?: string;
  /** Server-fetched doctors for this route (see src/lib/api/server.ts's getAllDoctors).
   * Passed to BOTH useDoctors() call sites below (this component's own, and
   * DoctorDirectory's) — they share one React Query cache entry by queryKey, and
   * whichever of the two mounts/observes first is the one that actually seeds it,
   * so both need the same seed to avoid depending on render order. */
  initialDoctors?: Doctor[];
  /** Visible breadcrumb trail (see PageBreadcrumb) for pSEO hub pages that reuse this
   * component — e.g. /specialties/{specialty}/{city}/{area}. Previously those pages had no
   * on-site navigation trail into their own hierarchical URL structure, only the XML sitemap.
   * Omitted on the plain homepage. */
  breadcrumb?: ReactNode;
  /** This page's heading (the H1's readable text), e.g. "General Physicians in Kishanganj, Bihar". Omitted on the plain homepage. */
  pageHeading?: string;
  /** Written guide shown under the doctor list (see LocalGuideSection). Omitted where none is written. */
  guide?: ReactNode;
  /** Unclaimed doctors ("More doctors nearby · appointment by request"), shown after the partner doctors. */
  moreDoctors?: ReactNode;
  /** The newest Health Wiki articles (see LatestArticles). Only the plain homepage passes it. */
  articles?: ReactNode;
}

export default function HomeClient({
  initialSpecialtyId = "",
  initialCityId = "",
  initialArea = "",
  initialQuery = "",
  initialDoctors,
  breadcrumb,
  pageHeading,
  guide,
  moreDoctors,
  articles,
}: HomeClientProps = {}) {
  // Seeds the shared doctors cache for the parts of the site that read it (see useDoctors).
  useDoctors(initialDoctors ? { doctors: initialDoctors, notConfigured: false } : undefined);

  // A page made for one city (/specialties/{specialty}/{city}) lists that city until the patient changes their place.
  // Anywhere else doctors are listed by distance from the patient: their phone's position, or the town they chose.
  const [pageCity, setPageCity] = useState<CityOption | null>(() =>
    initialCityId ? CITIES.find((c) => c.id === initialCityId) ?? resolveCity(initialCityId, initialDoctors ?? []) : null
  );
  const [anywhere, setAnywhere] = useState(false);
  const { point } = usePatientPoint();
  const { city: sharedCity } = useSharedLocation();
  const { t } = useTranslation();
  const [bookFor, setFor] = useState<BookFor | null>(null);
  useEffect(() => setFor(getBookFor()), []);
  const newPlace = () => { setPageCity(null); setAnywhere(false); };

  const [query, setQuery] = useState(initialQuery);
  const [specialtyId, setSpecialtyId] = useState(initialSpecialtyId);
  // On a phone the doctors take the whole screen once a problem is chosen; the phone's own back button returns.
  const [results, setResults] = useState(false);

  const showResults = useCallback(() => {
    setResults((was) => {
      if (!was) window.history.pushState({ ...(window.history.state ?? {}), ddResults: true }, "");
      return true;
    });
    window.scrollTo({ top: 0 });
  }, []);
  const leaveResults = useCallback(() => {
    setResults(false);
    setQuery("");
    setSpecialtyId("");
  }, []);
  useEffect(() => {
    if (!results) return;
    window.addEventListener("popstate", leaveResults);
    return () => window.removeEventListener("popstate", leaveResults);
  }, [results, leaveResults]);

  // ?q= and ?specialty= : the search box Google shows for the site, and the problems on a doctor's page, both land here.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const q = p.get("q")?.trim();
    const s = p.get("specialty");
    if (q) setQuery(q.slice(0, 200));
    if (s && specialties.some((x) => x.id === s)) setSpecialtyId(s);
    if (q || s) setResults(true);
  }, []);

  function handleSpecialty(id: string) {
    setSpecialtyId(id);
    setQuery("");
    if (id) showResults();
  }

  return (
    <BookingProvider>
    <div className="flex min-h-screen flex-col bg-dd-ground font-sans text-[15px] leading-[1.4] text-dd-ink">
      <AnalyticsTracker title="Doctor Dekho — Find a Doctor Near Me | NexEagle" />
      <div className={cn("contents", results && "max-md:hidden")}>
        <PatientTopBar location onLocationChange={newPlace} />
        {breadcrumb}
      </div>
      {bookFor && (
        <p className="w-full max-w-none border-b border-dd-line bg-dd-tint px-4 text-center text-sm">
          {t("family.bookingFor", { name: bookFor.name })}{" "}
          <button type="button" onClick={() => { setBookFor(null); setFor(null); }} className="min-h-[44px] font-semibold text-dd-teal underline underline-offset-[3px]">{t("family.bookingForStop")}</button>
        </p>
      )}

      <main className="w-full flex-1 min-[1200px]:mx-auto min-[1200px]:grid min-[1200px]:max-w-[1360px] min-[1200px]:grid-cols-[290px_minmax(0,1fr)_340px] min-[1200px]:gap-7 min-[1200px]:px-8 min-[1200px]:pb-8 min-[1200px]:pt-6">
        <div className={cn(results && "max-md:hidden")}>
          <PatientHero pageHeading={pageHeading} query={query} onQueryChange={setQuery} onSearch={(q) => { if (q.trim()) showResults(); }} specialtyId={specialtyId} onSpecialtyChange={handleSpecialty} />
        </div>
        <DoctorDirectory
          city={pageCity ?? (point || anywhere ? null : sharedCity)}
          area={initialArea}
          coords={pageCity || anywhere ? null : point}
          onNewPlace={newPlace}
          onAnywhere={() => { setPageCity(null); setAnywhere(true); }}
          query={query}
          specialtyId={specialtyId}
          initialDoctors={initialDoctors}
          onBack={results ? () => (window.history.state?.ddResults ? window.history.back() : leaveResults()) : undefined}
        />
        <BookingAside />
      </main>

      <div className="px-4 pb-6 md:px-6 min-[1200px]:hidden"><WhatsAppInstead /></div>

      {moreDoctors}

      {guide}

      {articles}

      <PatientFooter />
    </div>
    </BookingProvider>
  );
}
