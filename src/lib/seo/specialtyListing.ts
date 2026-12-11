import type { Doctor } from "@/data/patient";
import { focusAreaInfo } from "@/lib/seo/focusArea";

// What a speciality-in-a-town page can say about the doctors it lists, using only their records: a list for search
// engines (the same doctors the page shows) and the pages around it (hospitals, conditions) for readers and crawlers.

const slugify = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/** An ItemList of the listed doctors, each pointing at its own page. `slugs` is uniqueDoctorSlugs() over all doctors. */
export function doctorListSchema(input: { name: string; doctors: Doctor[]; slugs: Map<string, string>; siteUrl: string }) {
  const items = input.doctors.filter((d) => input.slugs.get(d.id));
  if (items.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: input.name,
    numberOfItems: items.length,
    itemListElement: items.map((d, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: d.name,
      url: `${input.siteUrl}/doctors/${input.slugs.get(d.id)}`,
    })),
  };
}

export interface RelatedLink {
  label: string;
  href: string;
}

/**
 * Links from a speciality-in-a-town page to our other pages about the same doctors: the hospitals they work at, and a
 * page for each focus area they carry in this town. Both exist whenever a listed doctor carries them (the sitemap uses
 * the same rule), so no link goes to an empty page.
 */
export function relatedLinks(input: { doctors: Doctor[]; cityId: string; cityLabel: string; limit?: number }): { hospitals: RelatedLink[]; conditions: RelatedLink[] } {
  const limit = input.limit ?? 8;
  const hospitals = new Map<string, RelatedLink>();
  const conditions = new Map<string, RelatedLink>();
  for (const d of input.doctors) {
    const name = d.hospitalName?.trim();
    if (name && slugify(name)) hospitals.set(slugify(name), { label: name, href: `/hospitals/${slugify(name)}` });
    for (const f of d.focusAreas ?? []) {
      const slug = slugify(f);
      if (!slug || conditions.has(slug)) continue;
      const info = focusAreaInfo(f);
      conditions.set(slug, { label: `${info.isRole ? info.plural : `Doctors for ${info.label}`} in ${input.cityLabel}`, href: `/conditions/${slug}/${input.cityId}` });
    }
  }
  return { hospitals: Array.from(hospitals.values()).slice(0, limit), conditions: Array.from(conditions.values()).slice(0, limit) };
}
