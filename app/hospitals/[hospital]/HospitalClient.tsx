"use client";

import type { ReactNode } from "react";
import DoctorCard, { kmText } from "@/components/patient/DoctorCard";
import DoctorLocationMap from "@/components/patient/DoctorLocationMap";
import PatientFooter from "@/components/patient/PatientFooter";
import PatientTopBar from "@/components/patient/PatientTopBar";
import { BookingProvider } from "@/components/patient/booking/BookingContext";
import { useNavigation } from "@/components/navigation/NavigationProvider";
import type { Doctor } from "@/data/patient";
import { haversineDistance } from "@/lib/geo";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { usePatientPoint } from "@/lib/location/usePatientPoint";
import { joinAddress } from "@/lib/navigation";
import { toDialablePhone } from "@/lib/phone";

export interface HospitalInfo { name: string; address?: string; city?: string; state?: string; pincode?: string; phone?: string; latitude?: number; longitude?: number }

/** One hospital: where it is, how to reach it, and the doctors who sit there. */
export default function HospitalClient({ hospital, doctors, breadcrumb, faq }: { hospital: HospitalInfo; doctors: Doctor[]; breadcrumb?: ReactNode; faq?: ReactNode }) {
  const { t } = useTranslation();
  const { openNavigation } = useNavigation();
  const { point } = usePatientPoint();
  const hasPin = hospital.latitude != null && hospital.longitude != null;
  const km = point && hasPin ? kmText(haversineDistance(point.lat, point.lon, hospital.latitude!, hospital.longitude!)) : null;
  const address = joinAddress(hospital.address, hospital.city, hospital.state, hospital.pincode);
  const phone = toDialablePhone(hospital.phone);

  return (
    <BookingProvider aside={false}>
      <div className="flex min-h-screen flex-col bg-dd-ground text-[15px] leading-[1.4] text-dd-ink">
        <PatientTopBar showBackButton location />
        {breadcrumb}
        <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-5 md:py-7">
          <h1 className="font-display text-[22px] font-bold leading-tight tracking-[-0.02em] md:text-[26px]">{hospital.name}{hospital.city ? `, ${hospital.city}` : ""}</h1>
          {address && <p className="mt-1.5 text-dd-text">{address}</p>}
          {km && <p className="mt-0.5 font-semibold">{t("card.kmFromYou", { km })}</p>}
          <div className="mt-3 grid auto-cols-fr grid-flow-col gap-2.5">
            {(hasPin || address) && (
              <button type="button" onClick={() => openNavigation({ name: hospital.name, latitude: hospital.latitude, longitude: hospital.longitude, address })} className="h-[52px] rounded-xl bg-dd-teal font-semibold text-white">{t("doctorCard.directions")}</button>
            )}
            {phone && <a href={phone.href} className="flex h-[52px] items-center justify-center rounded-xl border-[1.5px] border-dd-teal bg-white font-semibold text-dd-deep">{t("card.call")}</a>}
          </div>
          {hasPin && <div className="mt-3"><DoctorLocationMap latitude={hospital.latitude!} longitude={hospital.longitude!} from={point} label={hospital.name} address={address} /></div>}
          <h2 className="mb-2.5 mt-6 font-display text-xl font-semibold leading-tight tracking-normal">{t("hospital.doctorsHere")}</h2>
          {doctors.length > 0 ? (
            <div className="flex flex-col gap-2.5 md:gap-3">
              {[...doctors].sort((a, b) => Number(b.isAvailableToday === true) - Number(a.isAvailableToday === true)).map((d) => <DoctorCard key={d.id} doctor={d} />)}
            </div>
          ) : <p className="text-dd-dim">{t("hospital.none")}</p>}
        </main>
        {faq}
        <PatientFooter />
      </div>
    </BookingProvider>
  );
}
