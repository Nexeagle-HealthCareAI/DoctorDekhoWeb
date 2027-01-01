"use client";

import Link from "next/link";
import DoctorCard from "@/components/patient/DoctorCard";
import { BookingProvider } from "@/components/patient/booking/BookingContext";
import type { ArticleDoctors } from "@/lib/health-wiki/articleDoctors";
import { haversineDistance } from "@/lib/geo";
import { usePatientPoint } from "@/lib/location/usePatientPoint";
import { WIKI_H2 } from "./WikiFrame";

/** At the end of a medical guide: the doctor to see about it, with their next times, so a reader can book from here. */
export default function ArticleDoctorCards({ heading, doctors, more }: ArticleDoctors) {
  const { point } = usePatientPoint();
  return (
    <BookingProvider aside={false}>
      <section id="see-a-doctor" aria-labelledby="see-a-doctor-heading" className="mt-10 scroll-mt-24 rounded-[14px] bg-dd-tint p-4 md:p-5">
        <h2 id="see-a-doctor-heading" className={WIKI_H2}>{heading}</h2>
        {doctors.length > 0 ? (
          <div className="mt-3.5 flex flex-col gap-2.5">
            {doctors.map((d) => <DoctorCard key={d.id} doctor={point && d.latitude != null && d.longitude != null ? { ...d, distanceKm: haversineDistance(point.lat, point.lon, d.latitude, d.longitude) } : d} />)}
          </div>
        ) : <p className="mt-1.5 text-dd-text">Find a doctor near you and send a booking request. No login is needed.</p>}
        <Link href={more} className={doctors.length > 0 ? "mt-2 inline-flex min-h-[44px] items-center font-semibold text-dd-teal underline underline-offset-[3px]" : "mt-3.5 inline-flex h-12 items-center rounded-xl bg-dd-teal px-5 font-semibold text-white"}>{doctors.length > 0 ? "Other doctors" : "Find a doctor"}</Link>
      </section>
    </BookingProvider>
  );
}
