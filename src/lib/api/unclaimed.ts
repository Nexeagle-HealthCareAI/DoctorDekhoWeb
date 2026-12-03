import { easyhmsFetchRevalidating } from "./server";
import type { PartnerAlternative, SpecialtyCount, UnclaimedDoctor, UnclaimedList } from "./unclaimedShared";

// Server-only: reads unclaimed doctors from 1HMSAPI. The types and helpers live in unclaimedShared, re-exported here.
export * from "./unclaimedShared";

export const UNCLAIMED_TAG = "unclaimed-doctors";
const REVALIDATE = 3600;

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


/** "Mon, Wed 5:00 pm – 8:00 pm" */
