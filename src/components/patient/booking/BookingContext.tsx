"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Doctor } from "@/data/patient";
import { useTranslation } from "@/lib/i18n/I18nContext";
import type { WindowId } from "@/lib/visit/timeWindows";
import { WHATSAPP_BUSINESS_NUMBER } from "@/lib/site";
import Sheet from "../Sheet";
import BookingPanel, { useVisitLabel } from "./BookingPanel";

export interface Pick { doctor: Doctor; date: string; windowId: WindowId | "" }
interface Value { pick: Pick | null; choose: (doctor: Doctor, date?: string, windowId?: WindowId) => void; close: () => void; wide: boolean }

const Context = createContext<Value | null>(null);
const WIDE = "(min-width: 1200px)";

/** One booking at a time for the page: beside the doctors on a wide screen (BookingAside), otherwise in a sheet. */
export function BookingProvider({ children, aside = true }: { children: ReactNode; /** False on a page without BookingAside: the form is then always a sheet. */ aside?: boolean }) {
  const [pick, setPick] = useState<Pick | null>(null);
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const m = window.matchMedia?.(WIDE);
    if (!m || !aside) return;
    const read = () => setWide(m.matches);
    read();
    m.addEventListener("change", read);
    return () => m.removeEventListener("change", read);
  }, [aside]);
  const choose = useCallback((doctor: Doctor, date = "", windowId: WindowId | "" = "") => setPick({ doctor, date, windowId }), []);
  const close = useCallback(() => setPick(null), []);
  const value = useMemo(() => ({ pick, choose, close, wide }), [pick, choose, close, wide]);
  return (
    <Context.Provider value={value}>
      {children}
      {pick && !wide && <BookingSheet pick={pick} />}
    </Context.Provider>
  );
}

export function useBooking(): Value {
  const v = useContext(Context);
  if (!v) throw new Error("useBooking must be used within a BookingProvider");
  return v;
}

function BookingSheet({ pick }: { pick: Pick }) {
  const { close } = useBooking();
  const { t } = useTranslation();
  const when = useVisitLabel(pick.date, pick.windowId);
  return (
    <Sheet title={when || t("booking.title")} sub={[pick.doctor.name, pick.doctor.hospitalName].filter(Boolean).join(", ")} onClose={close}>
      <BookingPanel key={pick.doctor.id} />
    </Sheet>
  );
}

export function WhatsAppInstead({ className = "" }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <a href={`https://wa.me/${WHATSAPP_BUSINESS_NUMBER}?text=${encodeURIComponent("Hi, I need help finding a doctor.")}`} target="_blank" rel="noopener noreferrer"
      className={`flex h-12 items-center justify-center rounded-xl border-[1.5px] border-dd-teal bg-white font-semibold text-dd-deep ${className}`}>
      {t("booking.whatsappInstead")}
    </a>
  );
}

/** "Your booking", the right-hand column of a wide screen. */
export function BookingAside() {
  const { pick, close, wide } = useBooking();
  const { t } = useTranslation();
  const when = useVisitLabel(pick?.date ?? "", pick?.windowId ?? "");
  return (
    <aside aria-label={t("booking.yours")} className="hidden self-start min-[1200px]:sticky min-[1200px]:top-[89px] min-[1200px]:block min-[1200px]:max-h-[calc(100vh-105px)] min-[1200px]:overflow-y-auto">
      {pick && wide ? (
        <div className="flex flex-col gap-3.5 rounded-2xl border border-dd-line bg-white p-[18px]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold leading-tight tracking-normal text-dd-ink">{when || t("booking.title")}</h2>
              <p className="text-sm text-dd-dim">{[pick.doctor.name, pick.doctor.hospitalName].filter(Boolean).join(", ")}</p>
            </div>
            <button type="button" onClick={close} aria-label={t("booking.close")} className="-mr-2 -mt-1.5 flex h-11 w-11 shrink-0 items-center justify-center text-dd-ink">
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
          <BookingPanel key={pick.doctor.id} />
        </div>
      ) : (
        <div className="flex flex-col gap-3.5 rounded-2xl border border-dd-line bg-white p-5">
          <h2 className="font-display text-xl font-semibold tracking-normal text-dd-ink">{t("booking.yours")}</h2>
          <p className="text-dd-text">{t("booking.pressTime")}</p>
          <ul className="flex flex-col gap-2 border-t border-dd-line pt-3.5 text-dd-text">
            <li>{t("booking.noLogin")}</li>
            <li>{t("booking.payThere")}</li>
            <li>{t("booking.theyConfirm")}</li>
          </ul>
          <WhatsAppInstead />
        </div>
      )}
    </aside>
  );
}
