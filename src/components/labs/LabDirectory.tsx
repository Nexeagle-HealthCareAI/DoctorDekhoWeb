"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { kmText } from "@/components/patient/DoctorCard";
import LocationButton from "@/components/patient/LocationSheet";
import PatientFooter from "@/components/patient/PatientFooter";
import PatientTopBar from "@/components/patient/PatientTopBar";
import { labSlug, type Lab } from "@/data/labs";
import { haversineDistance } from "@/lib/geo";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { usePatientPoint } from "@/lib/location/usePatientPoint";

/** Every listed lab, nearest first, found by its name, a test it does, or its town. Laid out as the hospitals page is. */
export default function LabDirectory({ labs }: { labs: Lab[] }) {
  const { t } = useTranslation();
  const { point } = usePatientPoint();
  const [query, setQuery] = useState("");

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return labs
      .filter((l) => !q || [l.name, l.city, ...l.testCategories].join(" ").toLowerCase().includes(q))
      .map((l) => ({ ...l, km: point && l.latitude != null && l.longitude != null ? haversineDistance(point.lat, point.lon, l.latitude, l.longitude) : 999999 }))
      .sort((a, b) => a.km - b.km || a.name.localeCompare(b.name));
  }, [labs, query, point]);

  return (
    <div className="flex min-h-screen flex-col bg-dd-ground text-[15px] leading-[1.4] text-dd-ink">
      <PatientTopBar showBackButton location />
      <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-5 md:py-7">
        <h1 className="font-display text-[22px] font-bold leading-tight tracking-[-0.02em] md:text-[26px]">{t("labs.title")}</h1>
        {labs.length === 0 ? (
          <div className="mt-3 rounded-[14px] border border-dd-line bg-white p-4">
            <p>{t("labs.empty")}</p>
            <Link href="/hospitals" className="mt-3.5 inline-flex h-12 items-center rounded-xl bg-dd-teal px-5 font-semibold text-white">{t("labs.hospitals")}</Link>
          </div>
        ) : (
          <>
            {point && <p className="mt-1 text-dd-dim">{t("hospitals.sub")} <LocationButton inline /></p>}
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label={t("labs.search")} placeholder={t("labs.search")} className="mt-3 h-[52px] w-full rounded-xl border-[1.5px] border-dd-edge bg-white px-3.5 text-base placeholder:text-dd-dim focus:outline-none focus:ring-2 focus:ring-dd-teal" />
            {shown.length === 0 ? <p role="status" className="mt-6 text-dd-dim">{t("labs.none")}</p> : (
              <ul className="mt-3 flex flex-col gap-2.5">
                {shown.map((l) => (
                  <li key={l.id}>
                    <Link href={`/labs/${labSlug(l, l.city)}`} className="flex items-start justify-between gap-3 rounded-[14px] border border-dd-line bg-white px-4 py-3.5">
                      <span className="min-w-0 text-dd-ink">
                        <span className="block font-bold text-inherit">{l.name}</span>
                        {(l.address || l.city) && <span className="block text-sm text-dd-dim">{[l.address, l.city].filter(Boolean).join(", ")}</span>}
                        {l.testCategories.length > 0 && <span className="mt-1 line-clamp-2 text-sm text-dd-text">{l.testCategories.join(", ")}</span>}
                      </span>
                      {kmText(l.km) && <span className="shrink-0 text-right text-sm font-semibold text-dd-ink">{kmText(l.km)} km<span className="block text-xs font-normal text-dd-dim">{t("card.fromYou")}</span></span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>
      <PatientFooter />
    </div>
  );
}
