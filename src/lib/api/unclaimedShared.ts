// Types and small helpers for unclaimed doctors that both the server and the browser use. Nothing here may import
// server-only code (next/headers, secrets): client components import this file directly.


// Unclaimed doctors (1HMSAPI /public/unclaimed): doctors whose hospital is not on 1HMS, listed by the NexEagle team. They are kept apart
// from partner doctors on purpose: a partner can be booked instantly, an unclaimed doctor only requested ("we confirm with the clinic").
// Pages read them with hourly revalidation, like the partner directory.

export interface ScheduleDay { day: string; from: string; to: string }

export interface UnclaimedClinic {
  clinicId: string;
  name: string;
  kind: string;
  address?: string | null;
  landmark?: string | null;
  city: string;
  state?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  receptionPhone?: string | null;
  has24x7Emergency: boolean;
  hasAmbulance: boolean;
  hasLab: boolean;
  hasXray: boolean;
  hasPharmacy: boolean;
  pmjayEmpanelled: boolean;
}

export interface UnclaimedChamber {
  chamberId: string;
  isPrimary: boolean;
  days: ScheduleDay[];
  tokenStartTime?: string | null;
  walkInMode: string;
  fee?: number | null;
  freeFollowUpDays?: number | null;
  clinic: UnclaimedClinic;
}

export interface UnclaimedDoctor {
  kind: "unclaimed";
  id: string;
  name: string;
  slug: string;
  gender?: string | null;
  specialty?: string | null;
  specialtyCategory?: string | null;
  focusAreas?: string | null;
  qualifications?: string | null;
  experienceYears?: number | null;
  languages?: string | null;
  registrationChecked: boolean;
  /** The doctor or clinic claimed the profile and our team approved it. */
  ownerVerified?: boolean;
  lastVerifiedAt?: string | null;
  acceptsRequests: boolean;
  chambers: UnclaimedChamber[];
}

export interface UnclaimedList { items: UnclaimedDoctor[]; total: number }
export interface SpecialtyCount { category: string; city: string; count: number }
export interface PartnerAlternative { doctorId: string; name: string; specialty?: string | null; hospitalName: string; city: string }


const ORDER = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function opdText(days: ScheduleDay[]): string {
  if (days.length === 0) return "Days not known: call the clinic";
  const groups = new Map<string, string[]>();
  for (const d of [...days].sort((a, b) => ORDER.indexOf(a.day) - ORDER.indexOf(b.day))) {
    const key = `${clock(d.from)} – ${clock(d.to)}`;
    groups.set(key, [...(groups.get(key) ?? []), d.day]);
  }
  return Array.from(groups.entries()).map(([h, list]) => `${list.join(", ")} ${h}`).join(" · ");
}

export function clock(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h)) return hhmm;
  const suffix = h >= 12 ? "pm" : "am";
  return `${((h + 11) % 12) + 1}:${String(m || 0).padStart(2, "0")} ${suffix}`;
}

/** The next dates (India) the doctor sits at this chamber, for the request form. */
export function nextOpdDates(days: ScheduleDay[], from: Date, count = 6): Date[] {
  const names = new Set(days.map((d) => d.day));
  const out: Date[] = [];
  const ist = new Date(from.getTime() + 5.5 * 3600_000);
  const minutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  const toMin = (t: string) => Number(t.split(":")[0]) * 60 + Number(t.split(":")[1] ?? 0);
  for (let i = 0; i < 31 && out.length < count; i++) {
    const d = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + i));
    const name = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()];
    if (!names.has(name)) continue;
    // Today only while the doctor is still sitting (more than half an hour of the session left), as firstChoice picks.
    if (i === 0 && !days.some((x) => x.day === name && toMin(x.to) - 30 > minutes)) continue;
    out.push(d);
  }
  return out;
}

/**
 * The times of day a patient can ask for on one day: only those the doctor's sessions that day overlap (morning before 12, afternoon
 * 12–4, evening after 4). A 5–8 pm OPD offers only the evening; with no sessions known, all three.
 */
export function slotsFor(sessions: { from: string; to: string }[]): ("morning" | "afternoon" | "evening")[] {
  if (sessions.length === 0) return ["morning", "afternoon", "evening"];
  const toMin = (t: string) => Number(t.split(":")[0]) * 60 + Number(t.split(":")[1] ?? 0);
  const windows: [("morning" | "afternoon" | "evening"), number, number][] = [["morning", 0, 720], ["afternoon", 720, 960], ["evening", 960, 1440]];
  return windows.filter(([, a, b]) => sessions.some((s) => toMin(s.from) < b && toMin(s.to) > a)).map(([id]) => id);
}

export function directionsUrl(c: UnclaimedClinic): string {
  const dest = c.latitude != null && c.longitude != null ? `${c.latitude},${c.longitude}` : [c.name, c.address, c.city].filter(Boolean).join(", ");
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
}

/** The time of day a session starting at "HH:mm" falls in: the patient's default choice. */
export function slotFor(from: string): "morning" | "afternoon" | "evening" {
  const h = Number(from.split(":")[0]);
  return h < 12 ? "morning" : h < 16 ? "afternoon" : "evening";
}

/**
 * The day and time of day picked for the patient before they touch anything: the next OPD day whose session hasn't ended yet (today
 * only while the doctor is still sitting), and that day's first session.
 */
export function firstChoice(days: ScheduleDay[], now: Date): { date: string; slot: string } | null {
  const ist = new Date(now.getTime() + 5.5 * 3600_000);
  const today = ist.toISOString().slice(0, 10);
  const minutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  const toMin = (t: string) => Number(t.split(":")[0]) * 60 + Number(t.split(":")[1] ?? 0);
  for (const d of nextOpdDates(days, now, 3)) {
    const iso = d.toISOString().slice(0, 10);
    const name = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()];
    const sessions = days.filter((x) => x.day === name).sort((a, b) => toMin(a.from) - toMin(b.from));
    const open = iso === today ? sessions.filter((s) => toMin(s.to) - 30 > minutes) : sessions;
    if (open.length > 0) return { date: iso, slot: slotFor(open[0].from) };
  }
  return null;
}

/** Where a request is, for the patient's tracker: 1 sent, 2 with the clinic, 3 confirmed, 4 visited; or a word for the other ends. */
export function requestStep(status: string): { step: number; end?: "suggested" | "declined" | "expired" | "cancelled" | "no_show" } {
  switch (status) {
    case "new": return { step: 1 };
    case "calling": case "sent": return { step: 2 };
    case "confirmed": return { step: 3 };
    case "visited": return { step: 4 };
    case "suggested": return { step: 2, end: "suggested" };
    case "declined": case "expired": case "cancelled": case "no_show": return { step: 2, end: status };
    default: return { step: 1 };
  }
}
