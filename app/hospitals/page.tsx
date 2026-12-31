import type { Metadata } from "next";
import AnalyticsTracker from "@/components/AnalyticsTracker";
import { getAllDoctors, getAllHospitals } from "@/lib/api/server";
import HospitalsClient, { type HospitalRow } from "./HospitalsClient";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Hospitals Near You",
  description:
    "Find hospitals and clinics near you on NexEagle Doctor Dekho. See each hospital's exact location on the map and get turn-by-turn directions.",
  alternates: { canonical: "/hospitals" },
};

const hospitalSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export default async function HospitalsPage() {
  const [{ hospitals }, { doctors }] = await Promise.all([getAllHospitals(), getAllDoctors()]);

  // The hospitals of the listed doctors, and any other listed hospital. The doctors' own records come first because a
  // hospital with doctors to book must be here even when the hospital list is empty (it was, on the live site).
  const rows = new Map<string, HospitalRow>();
  for (const d of doctors) {
    const name = d.hospitalName?.trim();
    if (!name) continue;
    const slug = hospitalSlug(name);
    const row = rows.get(slug) ?? { id: d.hospitalId ?? slug, name, slug, city: d.city || undefined, state: d.state || undefined, latitude: d.latitude, longitude: d.longitude, doctors: 0 };
    rows.set(slug, { ...row, doctors: row.doctors + 1 });
  }
  for (const h of hospitals) {
    const slug = hospitalSlug(h.name);
    const row = rows.get(slug);
    rows.set(slug, row ? { ...row, latitude: row.latitude ?? h.latitude, longitude: row.longitude ?? h.longitude } : { ...h, slug, doctors: 0 });
  }

  return (
    <>
      <AnalyticsTracker title="Hospitals Near You | NexEagle Doctor Dekho" />
      <HospitalsClient hospitals={Array.from(rows.values())} />
    </>
  );
}
