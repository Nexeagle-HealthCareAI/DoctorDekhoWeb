"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Doctor } from "@/data/patient";
import { useDoctorAvailability } from "@/lib/api/hooks";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { cn } from "@/lib/utils";
import { indiaDate, windowsFor } from "@/lib/visit/timeWindows";
import { useBooking } from "./booking/BookingContext";

const SHOWN = 3;

/** The next times this doctor really sits, today and tomorrow. Empty until the answer is in, or when there is none. */
export function useNextTimes(doctor: Doctor, ask = true) {
  const { t } = useTranslation();
  const day0 = ask ? indiaDate(0) : undefined;
  const day1 = ask ? indiaDate(1) : undefined;
  const today = useDoctorAvailability(doctor.id, doctor.isAvailableToday === false ? undefined : day0);
  const tomorrow = useDoctorAvailability(doctor.id, day1);

  return useMemo(() => {
    const of = (q: typeof today, date: string | undefined, label: string) =>
      date && q.data && !q.data.notConfigured && q.data.isAvailable ? windowsFor(date, q.data.windows).map((w) => ({ date, id: w.id, day: label, time: w.time })) : [];
    return [...of(today, day0, t("booking.today")), ...of(tomorrow, day1, t("booking.tomorrow"))].slice(0, SHOWN);
  }, [today, tomorrow, day0, day1, t]);
}

/**
 * The next three times this doctor really sits, today and tomorrow; a press opens the booking with that time chosen.
 * Asked for only when it comes on screen, so a long list does not send a request per doctor. Until the answer is in,
 * or when there is none, one "Choose a day and time" button stands in: never a guessed time.
 */
export default function QuickTimes({ doctor, solid = false, tall = false }: { doctor: Doctor; solid?: boolean; tall?: boolean }) {
  const { t } = useTranslation();
  const { pick, choose } = useBooking();
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || seen || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) setSeen(true); }, { rootMargin: "100px" });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);

  const times = useNextTimes(doctor, seen);

  const button = (on: boolean) =>
    cn("rounded-[10px] border-[1.5px] border-dd-teal text-center font-semibold leading-[1.2]", tall ? "h-[52px] text-sm md:h-12" : "h-[46px] text-[13px] md:h-11 md:text-sm", on || solid ? "bg-dd-teal text-white" : "bg-white text-dd-deep");

  return (
    <div ref={ref} className="relative z-10">
      {times.length > 0 ? (
        <div className="grid grid-cols-3 gap-2" role="group" aria-label={t("card.timesWith", { name: doctor.name })}>
          {times.map((s) => {
            const on = pick?.doctor.id === doctor.id && pick.date === s.date && pick.windowId === s.id;
            return (
              <button key={`${s.date}-${s.id}`} type="button" aria-pressed={on} onClick={() => choose(doctor, s.date, s.id)} className={button(on)}>
                <span className="block text-inherit md:inline">{s.day}</span> <span className="block text-inherit md:inline">{s.time}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <button type="button" onClick={() => choose(doctor)} className={cn(button(false), "w-full")}>{t("card.chooseTime")}</button>
      )}
    </div>
  );
}
