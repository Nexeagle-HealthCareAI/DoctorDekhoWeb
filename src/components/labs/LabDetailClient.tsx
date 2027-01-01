"use client";

import AnalyticsTracker from "@/components/AnalyticsTracker";
import { kmText } from "@/components/patient/DoctorCard";
import DoctorLocationMap from "@/components/patient/DoctorLocationMap";
import PatientFooter from "@/components/patient/PatientFooter";
import PatientTopBar from "@/components/patient/PatientTopBar";
import ShareButton from "@/components/patient/ShareButton";
import { useNavigation } from "@/components/navigation/NavigationProvider";
import type { Lab } from "@/data/labs";
import { haversineDistance } from "@/lib/geo";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { usePatientPoint } from "@/lib/location/usePatientPoint";
import { joinAddress } from "@/lib/navigation";
import { toDialablePhone } from "@/lib/phone";
import { SITE_URL } from "@/lib/site";

const H2 = "mb-2 mt-6 font-display text-xl font-semibold leading-tight tracking-normal";

/** One lab: where it is, how to reach it, and the tests it does. Laid out as a hospital's page is. */
export default function LabDetailClient({ lab, canonicalSlug }: { lab: Lab; canonicalSlug: string }) {
  const { t } = useTranslation();
  const { openNavigation } = useNavigation();
  const { point } = usePatientPoint();
  const hasPin = lab.latitude != null && lab.longitude != null;
  const km = point && hasPin ? kmText(haversineDistance(point.lat, point.lon, lab.latitude!, lab.longitude!)) : null;
  const address = joinAddress(lab.address, lab.city, lab.state, lab.pincode);
  const phone = toDialablePhone(lab.contactPhone);

  return (
    <div className="flex min-h-screen flex-col bg-dd-ground text-[15px] leading-[1.4] text-dd-ink">
      <AnalyticsTracker title={`${lab.name} | NexEagle Doctor Dekho`} />
      <PatientTopBar showBackButton location />
      <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-5 md:py-7">
        <h1 className="font-display text-[22px] font-bold leading-tight tracking-[-0.02em] md:text-[26px]">{lab.name}{lab.city ? `, ${lab.city}` : ""}</h1>
        {address && <p className="mt-1.5 text-dd-text">{address}</p>}
        {km && <p className="mt-0.5 font-semibold">{t("card.kmFromYou", { km })}</p>}
        <div className="mt-3 grid auto-cols-fr grid-flow-col gap-2.5">
          {(hasPin || address) && (
            <button type="button" onClick={() => openNavigation({ name: lab.name, latitude: lab.latitude, longitude: lab.longitude, address })} className="h-[52px] rounded-xl bg-dd-teal font-semibold text-white">{t("doctorCard.directions")}</button>
          )}
          {phone && <a href={phone.href} className="flex h-[52px] items-center justify-center rounded-xl border-[1.5px] border-dd-teal bg-white font-semibold text-dd-deep">{t("labs.call")}</a>}
        </div>
        {hasPin && <div className="mt-3"><DoctorLocationMap latitude={lab.latitude!} longitude={lab.longitude!} from={point} label={lab.name} address={address} /></div>}
        {lab.testCategories.length > 0 && (
          <section>
            <h2 className={H2}>{t("labs.tests")}</h2>
            <ul className="grid grid-cols-2 gap-x-7">{lab.testCategories.map((c) => <li key={c} className="flex min-h-[44px] items-center border-t border-dd-line py-2 font-semibold">{c}</li>)}</ul>
          </section>
        )}
        {lab.description && <section><h2 className={H2}>{t("labs.about")}</h2><p className="text-dd-text">{lab.description}</p></section>}
        {lab.registrationNumber && <p className="mt-6 text-sm text-dd-dim">{t("labs.registration")}: {lab.registrationNumber}</p>}
        {lab.contactEmail && <p className="mt-1"><a href={`mailto:${lab.contactEmail}`} className="inline-flex min-h-[44px] items-center font-semibold text-dd-teal underline underline-offset-[3px]">{lab.contactEmail}</a></p>}
        <div className="mt-3"><ShareButton title={`${lab.name} | Doctor Dekho`} text={`${lab.name}${lab.city ? ` in ${lab.city}` : ""}`} url={`${SITE_URL}/labs/${canonicalSlug}`} /></div>
      </main>
      <PatientFooter />
    </div>
  );
}
