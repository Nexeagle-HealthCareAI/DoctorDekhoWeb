"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import { kmText } from "@/components/patient/DoctorCard";
import LocationButton from "@/components/patient/LocationSheet";
import PatientFooter from "@/components/patient/PatientFooter";
import PatientTopBar from "@/components/patient/PatientTopBar";
import { haversineDistance } from "@/lib/geo";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { usePatientPoint } from "@/lib/location/usePatientPoint";

export interface HospitalRow { id: string; name: string; slug: string; city?: string; state?: string; latitude?: number; longitude?: number; doctors: number }

const PlacesMap = dynamic(() => import("@/components/patient/DoctorsMap"), { ssr: false });
const MAP_ON = Boolean(process.env.NEXT_PUBLIC_MAPBOX_TOKEN);

/** Every hospital, nearest first, each a plain link; the map is there for those who want it. */
export default function HospitalsClient({ hospitals }: { hospitals: HospitalRow[] }) {
  const { t } = useTranslation();
  const { point } = usePatientPoint();
  const [query, setQuery] = useState("");
  const [map, setMap] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return hospitals
      .filter((h) => !q || `${h.name} ${h.city ?? ""}`.toLowerCase().includes(q))
      .map((h) => ({ ...h, km: point && h.latitude != null && h.longitude != null ? haversineDistance(point.lat, point.lon, h.latitude, h.longitude) : 999999 }))
      .sort((a, b) => Number(picked.includes(b.id)) - Number(picked.includes(a.id)) || a.km - b.km || a.name.localeCompare(b.name));
  }, [hospitals, query, point, picked]);

  return (
    <div className="flex min-h-screen flex-col bg-dd-ground text-[15px] leading-[1.4] text-dd-ink">
      <PatientTopBar showBackButton location />
      <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-5 md:py-7">
        <h1 className="font-display text-[22px] font-bold leading-tight tracking-[-0.02em] md:text-[26px]">{t("hospitals.title")}</h1>
        {point && <p className="mt-1 text-dd-dim">{t("hospitals.sub")} <LocationButton inline /></p>}
        <div className="mt-3 flex gap-2">
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label={t("hospitals.search")} placeholder={t("hospitals.search")} className="h-[52px] min-w-0 flex-1 rounded-xl border-[1.5px] border-dd-edge bg-white px-3.5 text-base placeholder:text-dd-dim focus:outline-none focus:ring-2 focus:ring-dd-teal" />
          {MAP_ON && <button type="button" aria-pressed={map} onClick={() => setMap((v) => !v)} className="h-[52px] shrink-0 rounded-xl border-[1.5px] border-dd-teal bg-white px-4 font-semibold text-dd-deep">{t(map ? "map.list" : "map.map")}</button>}
        </div>
        {map && <div className="mt-3"><PlacesMap doctors={shown} point={point} selected={picked} onSelect={setPicked} /></div>}
        {shown.length === 0 ? <p role="status" className="mt-6 text-dd-dim">{t("hospitals.none")}</p> : (
          <ul className="mt-3 flex flex-col gap-2.5">
            {shown.map((h) => (
              <li key={h.id}>
                <Link href={`/hospitals/${h.slug}`} className="flex items-center justify-between gap-3 rounded-[14px] border border-dd-line bg-white px-4 py-3.5">
                  <span className="min-w-0 text-dd-ink">
                    <span className="block font-bold text-inherit">{h.name}</span>
                    <span className="block text-sm text-dd-dim">{[h.city, h.doctors === 1 ? t("hospitals.oneDoctor") : h.doctors > 1 && t("hospitals.doctors", { n: h.doctors })].filter(Boolean).join(" · ")}</span>
                  </span>
                  {kmText(h.km) && <span className="shrink-0 text-right text-sm font-semibold text-dd-ink">{kmText(h.km)} km<span className="block text-xs font-normal text-dd-dim">{t("card.fromYou")}</span></span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
      <PatientFooter />
    </div>
  );
}
