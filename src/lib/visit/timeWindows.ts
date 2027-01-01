import type { AvailabilityWindow } from "@/lib/api/mappers";
import type { TranslationKey } from "@/lib/i18n/dictionaries/en";

// The four 3-hour windows a patient can ask for, and which of them can still be offered on a given day.
// Everything is in India time, whatever the visitor's own clock says: the hospitals are in India.

export type WindowId = "morning" | "afternoon" | "evening" | "night";

export interface TimeWindow {
  id: WindowId;
  labelKey: TranslationKey;
  /** English name, for the note the hospital's front desk reads. */
  name: string;
  /** Shown to the patient, e.g. "3–6 pm". */
  time: string;
  /** Hours of the day, 24-hour clock. */
  from: number;
  to: number;
}

export const TIME_WINDOWS: TimeWindow[] = [
  { id: "morning", labelKey: "booking.morning", name: "Morning", time: "9–12", from: 9, to: 12 },
  { id: "afternoon", labelKey: "booking.afternoon", name: "Afternoon", time: "12–3 pm", from: 12, to: 15 },
  { id: "evening", labelKey: "booking.evening", name: "Evening", time: "3–6 pm", from: 15, to: 18 },
  { id: "night", labelKey: "booking.night", name: "Night", time: "6–9 pm", from: 18, to: 21 },
];

const INDIA_OFFSET_MIN = 330;
// A window that ends within half an hour is not worth travelling for.
const LEAST_TIME_LEFT_MIN = 30;

/** The date in India, "YYYY-MM-DD", this many days from now. */
export function indiaDate(daysFromNow = 0, now: Date = new Date()): string {
  return new Date(now.getTime() + INDIA_OFFSET_MIN * 60_000 + daysFromNow * 86_400_000).toISOString().slice(0, 10);
}

/** Minutes since midnight in India. */
export function indiaMinutes(now: Date = new Date()): number {
  const d = new Date(now.getTime() + INDIA_OFFSET_MIN * 60_000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

const minutes = (t?: string): number | null => {
  const m = /^(\d{1,2}):(\d{2})/.exec(t ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/**
 * The windows to offer on `date`: those the doctor sits in, without the ones already over today. When the hospital
 * gave no sitting hours (or hours outside 9 am to 9 pm), every window is offered and the hospital confirms.
 */
export function windowsFor(date: string, shifts: Pick<AvailabilityWindow, "startTime" | "endTime">[] = [], now: Date = new Date()): TimeWindow[] {
  const hours = shifts
    .map((s) => ({ from: minutes(s.startTime), to: minutes(s.endTime) }))
    .filter((s): s is { from: number; to: number } => s.from !== null && s.to !== null && s.to > s.from);
  const sitting = TIME_WINDOWS.filter((w) => hours.some((h) => h.from < w.to * 60 && h.to > w.from * 60));
  const offered = sitting.length > 0 ? sitting : TIME_WINDOWS;
  const today = indiaDate(0, now);
  if (date > today) return offered;
  if (date < today) return [];
  const at = indiaMinutes(now);
  return offered.filter((w) => {
    // A sitting that ends inside the window (1 pm in a 12 to 3 window) is over when the doctor leaves.
    const ends = hours.filter((h) => h.from < w.to * 60 && h.to > w.from * 60).map((h) => Math.min(h.to, w.to * 60));
    const end = ends.length > 0 ? Math.max(...ends) : w.to * 60;
    return at <= end - LEAST_TIME_LEFT_MIN;
  });
}
