import { easyhmsFetchRevalidating } from "./server";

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

const REVALIDATE = 3600;
export const UNCLAIMED_TAG = "unclaimed-doctors";

/** One doctor; { claimedDoctorId } when the doctor has joined 1HMS (the page redirects); null when not found or not published. */
export async function getUnclaimedDoctor(id: string): Promise<UnclaimedDoctor | { claimedDoctorId: string } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const r = await easyhmsFetchRevalidating<UnclaimedDoctor & { claimedDoctorId?: string }>(`/public/unclaimed/doctors/${id}`, { revalidate: REVALIDATE, tags: [UNCLAIMED_TAG] });
  if (!r.ok || !r.data) return null;
  if (r.data.claimedDoctorId) return { claimedDoctorId: r.data.claimedDoctorId };
  return r.data;
}

export async function getUnclaimedDoctors(filter: { city?: string; specialtyCategory?: string; search?: string; pageSize?: number } = {}): Promise<UnclaimedList> {
  const q = new URLSearchParams();
  if (filter.city) q.set("city", filter.city);
  if (filter.specialtyCategory) q.set("specialtyCategory", filter.specialtyCategory);
  if (filter.search) q.set("search", filter.search);
  q.set("pageSize", String(filter.pageSize ?? 50));
  const r = await easyhmsFetchRevalidating<UnclaimedList>(`/public/unclaimed/doctors?${q}`, { revalidate: REVALIDATE, tags: [UNCLAIMED_TAG] });
  return r.ok && r.data ? { items: r.data.items ?? [], total: r.data.total ?? 0 } : { items: [], total: 0 };
}

/** Every published unclaimed doctor, for the sitemap (50 a page, the API's limit). */
export async function getAllUnclaimedDoctors(): Promise<UnclaimedDoctor[]> {
  const all: UnclaimedDoctor[] = [];
  for (let page = 1; page <= 40; page++) {
    const r = await easyhmsFetchRevalidating<UnclaimedList>(`/public/unclaimed/doctors?page=${page}&pageSize=50`, { revalidate: REVALIDATE, tags: [UNCLAIMED_TAG] });
    const items = r.ok && r.data ? r.data.items ?? [] : [];
    all.push(...items);
    if (items.length < 50) break;
  }
  return all;
}

export async function getUnclaimedSpecialtyCounts(): Promise<SpecialtyCount[]> {
  const r = await easyhmsFetchRevalidating<SpecialtyCount[]>("/public/unclaimed/specialty-counts", { revalidate: REVALIDATE, tags: [UNCLAIMED_TAG] });
  return r.ok && Array.isArray(r.data) ? r.data : [];
}

export async function getPartnerAlternatives(doctorId: string): Promise<PartnerAlternative[]> {
  const r = await easyhmsFetchRevalidating<PartnerAlternative[]>(`/public/unclaimed/doctors/${doctorId}/alternatives`, { revalidate: REVALIDATE, tags: [UNCLAIMED_TAG] });
  return r.ok && Array.isArray(r.data) ? r.data : [];
}

// ---- shared formatting (server and client) ---------------------------------------------------------------------------

const ORDER = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** "Mon, Wed 5:00 pm – 8:00 pm" */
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
  for (let i = 0; i < 31 && out.length < count; i++) {
    const d = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + i));
    const name = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()];
    if (names.has(name)) out.push(d);
  }
  return out;
}

export function directionsUrl(c: UnclaimedClinic): string {
  const dest = c.latitude != null && c.longitude != null ? `${c.latitude},${c.longitude}` : [c.name, c.address, c.city].filter(Boolean).join(", ");
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
}
