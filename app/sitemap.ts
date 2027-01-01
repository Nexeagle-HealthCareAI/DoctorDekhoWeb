import { SITE_URL } from "@/lib/site";
import type { MetadataRoute } from "next";
import { getAllDoctors, getAllLabs } from "@/lib/api/server";
import { uniqueDoctorSlugs, specialties } from "@/data/patient";
import { getCmsConditionNames, getPlaces } from "@/lib/cms/site";
import { labSlug } from "@/data/labs";
import { getPublishedArticles } from "@/lib/health-wiki/server";
import { collectWriters, writerPath } from "@/lib/health-wiki/writers";
import { INSIGHTS_PATH, articlePath } from "@/lib/health-wiki/seo";
import { articlesOfTopic, topicPath, topicsInUse } from "@/lib/health-wiki/topics";
import { areaIsWorthAPage, filterDoctorsByCondition, filterDoctorsByLocation } from "@/lib/filters/doctorLocation";
import { getAllUnclaimedDoctors } from "@/lib/api/unclaimed";
import { specialtyIdForCategory } from "@/lib/api/mappers";
import { hasHindi, hiCondition, hiPath } from "@/lib/seo/hindi";

// Same naming the area pages use for their own doctor filter, so "has a doctor" here means the same as on the page.
const unslugify = (slug: string) => slug.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

// Must be dynamic. As a statically prerendered route (the old `revalidate = 3600`) the sitemap runs
// at BUILD time, where the doctors fetch fails and the try/catch below swallows it, freezing a
// sitemap with only the home page into the image — the live nexeagle.com sitemap had the same
// problem (23 URLs, 0 doctor/specialty pages). At request time the fetch works, and
// getAllDoctors() is itself cached, so this stays cheap.
export const dynamic = "force-dynamic";

const BASE_URL = SITE_URL;

type Entry = MetadataRoute.Sitemap[number];

/**
 * A page and, when it has one, its Hindi address (/hi/...), each naming the other as its language alternate, the
 * way Google reads hreflang in a sitemap.
 */
function withHindi(path: string, hindi: boolean, rest: Omit<Entry, "url" | "alternates">): Entry[] {
  if (!hindi) return [{ url: `${BASE_URL}${path}`, ...rest }];
  const alternates = { languages: { "en-IN": `${BASE_URL}${path}`, "hi-IN": `${BASE_URL}${hiPath(path)}`, "x-default": `${BASE_URL}${path}` } };
  return [{ url: `${BASE_URL}${path}`, ...rest, alternates }, { url: `${BASE_URL}${hiPath(path)}`, ...rest, alternates }];
}

const STATIC_ROUTES: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }[] = [
  { path: "/", priority: 1.0, changeFrequency: "daily" },
  { path: "/hospitals", priority: 0.6, changeFrequency: "weekly" },
  { path: "/join", priority: 0.5, changeFrequency: "monthly" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // The curated towns and markets, and those added in the CMS (Marketing → Manage Website → Places).
  const { cities, areasByCity } = await getPlaces();
  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.flatMap((r) =>
    withHindi(r.path, r.path === "/", { changeFrequency: r.changeFrequency, priority: r.priority }));

  let doctorEntries: MetadataRoute.Sitemap = [];
  let pseoEntries: MetadataRoute.Sitemap = [];

  try {
    const [{ doctors }, conditionNames] = await Promise.all([getAllDoctors(), getCmsConditionNames()]);
    const slugs = uniqueDoctorSlugs(doctors);
    doctorEntries = doctors.map((d) => ({
      url: `${BASE_URL}/doctors/${slugs.get(d.id)}`,
      changeFrequency: "weekly",
      priority: 0.7,
    }));

    // Generate Programmatic SEO links (Specialties, Cities, Conditions)
    const conditionSet = new Set<string>();
    for (const d of doctors) {
      for (const f of d.focusAreas) {
        conditionSet.add(f.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""));
      }
    }

    const conditions = Array.from(conditionSet);

    // A listing page with no doctor on it is noindex (see robotsWhenEmpty), so it is left out of the sitemap too.
    for (const s of specialties) {
      if (filterDoctorsByLocation(doctors, { specialtyId: s.id }).length === 0) continue;
      pseoEntries.push(...withHindi(`/specialties/${s.id}`, true, { changeFrequency: "weekly", priority: 0.8 }));
      for (const c of cities) {
        const inTown = filterDoctorsByLocation(doctors, { specialtyId: s.id, city: c.name, state: c.state });
        if (inTown.length === 0) continue;
        pseoEntries.push(...withHindi(`/specialties/${s.id}/${c.id}`, hasHindi(c.state), { changeFrequency: "weekly", priority: 0.8 }));

        const areas = areasByCity[c.id] || [];
        for (const a of areas) {
          const areaSlug = a.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
          // Left out while it would list the same doctors as the town (see areaIsWorthAPage).
          if (!areaIsWorthAPage(filterDoctorsByLocation(inTown, { city: c.name, state: c.state, area: unslugify(areaSlug) }), inTown)) continue;
          // Higher priority for hyper-local intent
          pseoEntries.push(...withHindi(`/specialties/${s.id}/${c.id}/${areaSlug}`, hasHindi(c.state), { changeFrequency: "weekly", priority: 0.9 }));
        }
      }
    }

    for (const cond of conditions) {
      const withCondition = filterDoctorsByCondition(doctors, cond);
      for (const c of cities) {
        const inTown = filterDoctorsByLocation(withCondition, { city: c.name, state: c.state });
        if (inTown.length === 0) continue;
        const hindi = hasHindi(c.state) && !!hiCondition(cond, conditionNames);
        pseoEntries.push(...withHindi(`/conditions/${cond}/${c.id}`, hindi, { changeFrequency: "weekly", priority: 0.8 }));
        
        const areas = areasByCity[c.id] || [];
        for (const a of areas) {
          const areaSlug = a.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
          if (!areaIsWorthAPage(filterDoctorsByLocation(inTown, { city: c.name, state: c.state, area: unslugify(areaSlug) }), inTown)) continue;
          pseoEntries.push(...withHindi(`/conditions/${cond}/${c.id}/${areaSlug}`, hindi, { changeFrequency: "weekly", priority: 0.9 }));
        }
      }
    }

    // Generate Hospital paths
    const hospitalSet = new Set<string>();
    for (const d of doctors) {
      if (d.hospitalName) {
        hospitalSet.add(d.hospitalName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""));
      }
    }

    for (const hospital of Array.from(hospitalSet)) {
      pseoEntries.push({
        url: `${BASE_URL}/hospitals/${hospital}`,
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }

  } catch (err) {
    // Sitemap generation must never fail the build over a flaky upstream call — but silently
    // swallowing this is exactly what produced the 23-URL/0-doctor-page incident this file's
    // own history describes, so at minimum surface it in server logs/monitoring.
    console.error("[sitemap] doctor/pSEO entry generation failed; sitemap will be missing these URLs:", err);
  }

  // Unclaimed doctors (appointment by request): their pages, and the specialty-and-town pages they fill that have no partner doctor.
  // Delisted and claimed doctors are not in the list, so their pages drop out (a claimed one redirects to the partner page).
  let unclaimedEntries: MetadataRoute.Sitemap = [];
  try {
    const unclaimed = await getAllUnclaimedDoctors();
    unclaimedEntries = unclaimed.map((d) => ({ url: `${BASE_URL}/doctors/${d.slug}`, changeFrequency: "weekly" as const, priority: 0.6 }));
    const have = new Set(pseoEntries.map((e) => e.url));
    for (const d of unclaimed) {
      const sid = specialtyIdForCategory(d.specialtyCategory);
      for (const ch of d.chambers) {
        const c = cities.find((x) => x.name.toLowerCase() === ch.clinic.city.toLowerCase());
        if (!sid || !c) continue;
        const url = `${BASE_URL}/specialties/${sid}/${c.id}`;
        if (have.has(url)) continue;
        have.add(url);
        unclaimedEntries.push(...withHindi(`/specialties/${sid}/${c.id}`, hasHindi(c.state), { changeFrequency: "weekly", priority: 0.8 }));
      }
    }
  } catch (err) {
    console.error("[sitemap] unclaimed doctor entry generation failed; sitemap will be missing these URLs:", err);
  }

  // Isolated from the block above: a labs API failure shouldn't also wipe out the doctor/pSEO
  // entries that already succeeded (previously labs were never in the sitemap at all, despite
  // /labs and /labs/[labSlug] having full metadata/canonical support).
  let labEntries: MetadataRoute.Sitemap = [];
  try {
    const { labs } = await getAllLabs();
    // The list itself only when it has a lab: an empty one is noindex (see app/labs/page.tsx).
    labEntries = [...(labs.length > 0 ? ["/labs"] : []), ...labs.map((l) => `/labs/${labSlug(l, l.city)}`)].map((path) => ({
      url: `${BASE_URL}${path}`,
      changeFrequency: "weekly",
      priority: 0.6,
    }));
  } catch (err) {
    console.error("[sitemap] lab entry generation failed; sitemap will be missing lab pages:", err);
  }

  // Health Wiki: its own block, so a Health Wiki API failure cannot drop the doctor or lab URLs.
  let wikiEntries: MetadataRoute.Sitemap = [];
  try {
    const articles = await getPublishedArticles();
    wikiEntries = [
      { url: `${BASE_URL}/health`, ...(articles[0] ? { lastModified: new Date(articles[0].updatedAt) } : {}), changeFrequency: "weekly", priority: 0.7 },
      // Listed only once it has an article: an empty page is not worth a search engine's visit.
      ...(articles.some((x) => x.type === "SECTOR_UPDATE") ? [{ url: `${BASE_URL}${INSIGHTS_PATH}`, changeFrequency: "weekly" as const, priority: 0.6 }] : []),
      ...articles.map((a) => ({
        url: `${BASE_URL}${articlePath(a)}`,
        lastModified: new Date(a.updatedAt),
        changeFrequency: "monthly" as const,
        priority: 0.8, // High priority for YMYL informational content
      })),
      // Each writer's and reviewing doctor's public page.
      ...collectWriters(articles).flatMap((w) => {
        const path = writerPath(w.person);
        const newest = [...w.written, ...w.reviewed].map((x) => x.updatedAt).sort().pop();
        return path ? [{ url: `${BASE_URL}${path}`, ...(newest ? { lastModified: new Date(newest) } : {}), changeFrequency: "monthly" as const, priority: 0.5 }] : [];
      }),
      // Each topic that has at least one article.
      ...topicsInUse(articles).map(({ topic }) => {
        const newest = articlesOfTopic(articles, topic.slug).map((x) => x.updatedAt).sort().pop();
        return { url: `${BASE_URL}${topicPath(topic.slug)}`, ...(newest ? { lastModified: new Date(newest) } : {}), changeFrequency: "weekly" as const, priority: 0.6 };
      }),
    ];
  } catch (err) {
    console.error("[sitemap] Health Wiki entry generation failed; sitemap will be missing these URLs:", err);
  }

  return [...staticEntries, ...doctorEntries, ...pseoEntries, ...unclaimedEntries, ...labEntries, ...wikiEntries];
}
