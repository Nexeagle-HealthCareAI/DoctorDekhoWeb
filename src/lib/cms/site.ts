import type { Metadata } from "next";
import { CITIES, AREAS_BY_CITY, cityId, type CityOption } from "@/data/patient";

// What the NexEagle CMS sets for this site in Marketing → Manage Website (CMS API: WebsitePublicController):
//   * the places served: towns and their markets, added to the curated CITIES and AREAS_BY_CITY below, so a new town or
//     market needs no code change;
//   * page text: a title, description, intro and questions for one page, applied by a person in the CMS. Pages without it
//     keep their templates.
// Both are read server-side, cached for five minutes, and fall back to nothing if the CMS cannot be reached: the site
// never depends on the CMS being up.

const CMS_API_URL = (process.env.NEXT_PUBLIC_CMS_API_URL || "https://cms-api.nexeagle.com").replace(/\/+$/, "");
const SITE = "doctordekho";
const REVALIDATE = 300;
export const CMS_SITE_TAG = "cms-site";

export interface CmsPlace { city: string; state: string; cityId: string; areas: string[]; alsoKnownAs: string[] }
export interface CmsFaq { q: string; a: string }
export interface CmsSection { heading: string; body: string }
export interface CmsLink { text: string; path: string }
export interface CmsAbout { about: string[]; alternateNames: string[] }
/**
 * One page's text from the CMS. Beyond the title, description, intro and questions (script 65): up to four sections,
 * links to other pages of this site, a short Hindi intro, and structured-data topics and other names.
 */
export interface CmsPageText {
  path: string; title?: string | null; description?: string | null; intro?: string | null; faq: CmsFaq[];
  sections?: CmsSection[]; links?: CmsLink[]; introHi?: string | null; about?: CmsAbout | null;
}

/** Only an address on this site: "/something", never another site or a script. */
export const isSitePath = (p: unknown): p is string =>
  typeof p === "string" && p.startsWith("/") && !p.startsWith("//") && p.length <= 300 && !/[\s:\\]/.test(p);

/** The CMS's extra slots, cleaned again here so a bad value can never reach the page. */
export function pageSlots(t: CmsPageText | null) {
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const sections = (t?.sections ?? []).map((x) => ({ heading: text(x?.heading, 100), body: text(x?.body, 2500) })).filter((x) => x.heading && x.body).slice(0, 4);
  const links = (t?.links ?? []).filter((l) => isSitePath(l?.path)).map((l) => ({ text: text(l.text, 80), path: l.path })).filter((l) => l.text).slice(0, 8);
  const introHi = /[\u0900-\u097F]/.test(t?.introHi ?? "") ? text(t?.introHi, 1500) : "";
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").map((x) => x.trim().slice(0, 80)).filter(Boolean).slice(0, 6) : []);
  return { sections, links, introHi, about: list(t?.about?.about), alternateNames: list(t?.about?.alternateNames) };
}

type Fetcher = (url: string, init?: RequestInit & { next?: { revalidate?: number; tags?: string[] } }) => Promise<Response>;

async function read<T>(what: string, fetchImpl: Fetcher = fetch): Promise<T[]> {
  try {
    const res = await fetchImpl(`${CMS_API_URL}/api/v1/website/public/${SITE}/${what}`, {
      headers: { Accept: "application/json" },
      next: { revalidate: REVALIDATE, tags: [CMS_SITE_TAG] },
    });
    if (!res.ok) return [];
    const body = (await res.json()) as { data?: unknown };
    return Array.isArray(body?.data) ? (body.data as T[]) : [];
  } catch {
    return [];
  }
}

export const getCmsPlaces = (fetchImpl?: Fetcher) => read<CmsPlace>("places", fetchImpl);

/** Hindi and Hinglish names of condition pages, added in the CMS (Manage Website → Hindi names), by the condition's address part. */
export type CmsConditionNames = Record<string, { hindi: string | null; hinglish: string[] }>;

/** The condition names set in the CMS, cached for an hour; empty when the CMS cannot be reached. */
export async function getCmsConditionNames(fetchImpl: Fetcher = fetch): Promise<CmsConditionNames> {
  try {
    const res = await fetchImpl(`${CMS_API_URL}/api/v1/website/public/${SITE}/condition-names`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 3600, tags: [CMS_SITE_TAG] },
    });
    if (!res.ok) return {};
    const body = (await res.json()) as { data?: unknown };
    const out: CmsConditionNames = {};
    for (const row of Array.isArray(body?.data) ? body.data : []) {
      const r = row as { slug?: unknown; hindi?: unknown; hinglish?: unknown };
      if (typeof r.slug !== "string" || !/^[a-z0-9-]{1,120}$/.test(r.slug)) continue;
      const hindi = typeof r.hindi === "string" && /[\u0900-\u097F]/.test(r.hindi) ? r.hindi.trim().slice(0, 60) : null;
      const hinglish = Array.isArray(r.hinglish) ? r.hinglish.filter((h): h is string => typeof h === "string" && /^[a-z0-9 ,'-]{1,40}$/i.test(h)).slice(0, 8) : [];
      out[r.slug] = { hindi, hinglish };
    }
    return out;
  } catch {
    return {};
  }
}

/** A Google review link is used only when it points at Google: search.google.com/local/writereview, g.page, google.com/maps… */
export function safeReviewUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const u = new URL(value.trim());
    if (u.protocol !== "https:") return null;
    const host = u.hostname.toLowerCase();
    const ok = host === "g.page" || host === "maps.app.goo.gl" || host === "goo.gl" || host === "google.com" || host.endsWith(".google.com") || /^(www\.)?google\.co\.in$/.test(host);
    return ok ? u.toString() : null;
  } catch {
    return null;
  }
}

/**
 * The "write a review" link of Doctor Dekho's own Google Business Profile, as the CMS has it (Business profile; read from Google
 * when the CMS reads the profile). Null when there is none or the CMS cannot be reached: the site then simply does not ask.
 */
export async function getGoogleReviewLink(fetchImpl: Fetcher = fetch): Promise<string | null> {
  try {
    const res = await fetchImpl(`${CMS_API_URL}/api/v1/website/public/${SITE}/review-link`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 3600, tags: [CMS_SITE_TAG] },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { data?: { url?: unknown } | null };
    return safeReviewUrl(body?.data?.url);
  } catch {
    return null;
  }
}
export const getCmsPageTexts = (fetchImpl?: Fetcher) => read<CmsPageText>("page-texts", fetchImpl);

/** A page address as the CMS keeps it: lower case, no trailing slash. */
export function normalizePath(path: string): string {
  let p = (path || "/").split(/[?#]/)[0].trim().toLowerCase();
  if (!p.startsWith("/")) p = `/${p}`;
  while (p.length > 1 && p.endsWith("/")) p = p.slice(0, -1);
  return p;
}

/** The page text applied in the CMS for this address, if any. */
export async function getPageText(path: string, fetchImpl?: Fetcher): Promise<CmsPageText | null> {
  const want = normalizePath(path);
  const texts = await getCmsPageTexts(fetchImpl);
  return texts.find((t) => normalizePath(t.path) === want) ?? null;
}

/**
 * The template's title and description, replaced by any applied in the CMS. A CMS title is used exactly as written
 * (no " | Doctor Dekho" added), so what the CMS preview shows is what Google gets.
 */
export function withPageText(meta: Metadata, text: CmsPageText | null): Metadata {
  if (!text || (!text.title && !text.description)) return meta;
  const description = text.description || meta.description;
  const og = { ...(meta.openGraph ?? {}), ...(text.title ? { title: text.title } : {}), ...(description ? { description } : {}) };
  return {
    ...meta,
    ...(text.title ? { title: { absolute: text.title } } : {}),
    description,
    openGraph: og,
    ...(meta.twitter ? { twitter: { ...meta.twitter, ...(text.title ? { title: text.title } : {}), ...(description ? { description } : {}) } } : {}),
  };
}

/** The curated towns and markets, with those set in the CMS added (curated entries win; nothing is removed). */
export function mergePlaces(cms: CmsPlace[]): { cities: CityOption[]; areasByCity: Record<string, string[]> } {
  const cities = [...CITIES];
  const areasByCity: Record<string, string[]> = Object.fromEntries(Object.entries(AREAS_BY_CITY).map(([k, v]) => [k, [...v]]));
  for (const p of cms) {
    const id = cityId(p.city, p.state);
    if (!cities.some((c) => c.id === id)) cities.push({ id, name: p.city, state: p.state });
    const list = areasByCity[id] ?? (areasByCity[id] = []);
    for (const a of p.areas ?? []) if (!list.some((x) => x.toLowerCase() === a.toLowerCase())) list.push(a);
  }
  return { cities, areasByCity };
}

export async function getPlaces(fetchImpl?: Fetcher) {
  return mergePlaces(await getCmsPlaces(fetchImpl));
}

/** A town by its address part, from the curated list or the CMS. */
export async function findCity(cityIdParam: string, fetchImpl?: Fetcher): Promise<CityOption | null> {
  const { cities } = await getPlaces(fetchImpl);
  return cities.find((c) => c.id === cityIdParam) ?? null;
}
