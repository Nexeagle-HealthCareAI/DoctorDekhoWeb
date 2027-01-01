"use client";

import Link from "next/link";
import DoctorPhoto from "@/components/patient/DoctorPhoto";
import QuickTimes from "@/components/patient/QuickTimes";
import { doctorSlug, type Doctor } from "@/data/patient";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { useNetworkStatus } from "@/lib/hooks/useNetworkStatus";
import { useBooking } from "./booking/BookingContext";
import { useKindOfDoctor } from "./kindOfDoctor";

/** "4.2" or "38"; null when the distance is not known (no position for the patient, or no map pin for the hospital). */
export function kmText(km: number | undefined): string | null {
  if (km === undefined || km >= 999999) return null;
  return km < 1 ? "1" : km < 10 ? km.toFixed(1) : String(Math.round(km));
}

/** What a patient decides on, in one look: who, what for, how far, how much, and when. */
export default function DoctorCard({ doctor }: { doctor: Doctor }) {
  const { t } = useTranslation();
  const { choose } = useBooking();
  const network = useNetworkStatus();
  const kind = useKindOfDoctor();

  const page = `/doctors/${doctorSlug(doctor, doctor.city)}`;
  const hospital = doctor.hospitalName ?? doctor.clinic;
  const fee = doctor.discountedFee ?? doctor.fee;
  const km = kmText(doctor.distanceKm);
  const slow = network.type === "2g" || network.type === "slow-2g" || network.saveData;
  const size = "h-[72px] w-16 md:h-[90px] md:w-20 shrink-0 rounded-[10px]";
  const otherDays = "relative z-10 -my-3 h-11 font-semibold text-dd-teal underline underline-offset-[3px]";

  return (
    <article className="relative flex flex-col gap-2.5 rounded-[14px] border border-dd-line bg-white p-3 md:gap-3 md:px-4 md:py-3.5">
      <div className="flex gap-3 md:gap-3.5">
        <DoctorPhoto photo={doctor.photo} name={doctor.name} initials={doctor.initials} gradient="" size={90} quality={slow ? 30 : 75}
          imageClassName={`${size} bg-dd-tint object-cover object-top`}
          fallbackClassName={`${size} flex items-center justify-center bg-dd-tint font-display text-xl font-bold text-dd-ink`} />
        <div className="min-w-0 flex-1 text-[13px] text-dd-dim md:text-sm">
          <h3 className="font-sans text-base font-bold leading-snug tracking-normal text-dd-ink md:text-[17px]">
            <Link href={page} className="relative z-10 text-dd-ink hover:underline">{doctor.name}</Link>
          </h3>
          <p className="text-sm font-medium text-dd-teal md:text-[15px]">{kind(doctor)}</p>
          <p>{[doctor.qualifications, doctor.experienceYears > 0 && t("card.years", { n: doctor.experienceYears })].filter(Boolean).join(" · ")}</p>
          <p>{doctor.rating !== undefined && doctor.reviewCount ? `★ ${t(doctor.reviewCount === 1 ? "card.ratingOne" : "card.rating", { rating: doctor.rating.toFixed(1), n: doctor.reviewCount })}` : t("card.noRating")}</p>
          <p className="hidden text-dd-text md:block">{hospital}</p>
          {km && <p className="hidden font-semibold text-dd-ink md:block">{t("card.kmFromYou", { km })}</p>}
        </div>
        <div className="shrink-0 text-right">
          {fee !== undefined && (
            <>
              <p className="text-base font-bold md:text-lg md:leading-snug">
                {doctor.discountedFee !== undefined && doctor.fee !== undefined && <s className="mr-1 text-[13px] font-normal text-dd-dim">₹{doctor.fee}</s>}₹{fee}
              </p>
              <p className="hidden text-[13px] text-dd-dim md:block">{t("card.payAtHospital")}</p>
            </>
          )}
          {km && <p className="text-sm font-semibold md:hidden">{km} km<span className="block text-xs font-normal text-dd-dim">{t("card.fromYou")}</span></p>}
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 text-[13px] md:hidden">
        <span className="text-dd-text">{hospital}</span>
        <button type="button" onClick={() => choose(doctor)} className={`${otherDays} whitespace-nowrap`}>{t("card.otherDays")}</button>
      </div>
      <QuickTimes doctor={doctor} />
      <div className="hidden items-center justify-between gap-3 text-sm md:flex">
        <button type="button" onClick={() => choose(doctor)} className={otherDays}>{t("card.otherDays")}</button>
        <span className="font-semibold text-dd-teal underline underline-offset-[3px]" aria-hidden="true">{t("card.fullProfile")}</span>
      </div>
      {/* A press anywhere else on the card opens the quick profile; the name opens the doctor's own page. */}
      <Link href={`${page}/book`} rel="nofollow" aria-label={`${t("card.fullProfile")}: ${doctor.name}`} className="absolute inset-0 rounded-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dd-teal" />
      {doctor.promoted && <p className="text-xs text-dd-dim">{t("doctorCard.featured")}</p>}
    </article>
  );
}
