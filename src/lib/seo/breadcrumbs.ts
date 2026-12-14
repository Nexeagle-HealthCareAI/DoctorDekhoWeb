import { SITE_URL } from "@/lib/site";

export interface Crumb { label: string; href?: string }

/** BreadcrumbList data from the same items as the visible trail; the last item is the page itself (`self`). */
export function breadcrumbSchema(items: Crumb[], self: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.label,
      item: `${SITE_URL}${c.href ?? self}`,
    })),
  };
}

export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
