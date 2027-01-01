import type { Metadata } from "next";
import { hasHindi, hiCondition, hiPath, hinglishNames, languageAlternates } from "@/lib/seo/hindi";
import { findCity, getCmsConditionNames, getPageText, withPageText } from "@/lib/cms/site";
import CmsPageTextSection from "@/components/patient/CmsPageTextSection";
import { notFound } from "next/navigation";
import { CITIES, AREAS_BY_CITY } from "@/data/patient";
import ListingPage from "@/components/patient/ListingPage";
import { Boxed, Questions } from "@/components/patient/ListingBox";
import { midSentence, nearestDoctors, summaryEn } from "@/lib/seo/listing";
import { getAllDoctors } from "@/lib/api/server";
import { filterDoctorsByCondition, filterDoctorsByLocation } from "@/lib/filters/doctorLocation";
import { SITE_URL } from "@/lib/site";
import { placeLabel } from "@/lib/seo/placeAliases";
import { robotsForArea } from "@/lib/seo/indexing";
import { descriptions, titles } from "@/lib/seo/titles";
import { buildFocusAreaFaq, focusAreaDescription, focusAreaHeading, focusAreaTitleArea, resolveFocusArea } from "@/lib/seo/focusArea";
import { doctorFaqSchema } from "@/lib/seo/doctorFaq";
import { jsonLdString } from "@/lib/health-wiki/seo";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/openGraph";

export const revalidate = 3600;

interface PageProps {
  params: { condition: string; city: string; area: string };
}

function slugify(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function unslugify(slug: string) {
  return slug.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

export async function generateStaticParams() {
  const { doctors } = await getAllDoctors();

  const conditionSet = new Set<string>();
  for (const d of doctors) {
    for (const f of d.focusAreas) {
      conditionSet.add(slugify(f));
    }
  }

  const params: { condition: string; city: string; area: string }[] = [];
  for (const cond of Array.from(conditionSet)) {
    for (const c of CITIES) {
      const areas = AREAS_BY_CITY[c.id] || [];
      for (const a of areas) {
        params.push({
          condition: cond,
          city: c.id,
          area: slugify(a),
        });
      }
    }
  }
  return params;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const city = await findCity(params.city);
  if (!city) return { title: "Not Found" };
  const cityLabel = placeLabel(city.name);

  const areaName = unslugify(params.area);
  const { doctors } = await getAllDoctors();
  const focus = resolveFocusArea(doctors, params.condition);
  const listed = filterDoctorsByLocation(filterDoctorsByCondition(doctors, params.condition), { city: city.name, state: city.state, area: areaName });

  const title = focusAreaTitleArea(focus, areaName, cityLabel);
  const description = focusAreaDescription(focus, `${areaName}, ${cityLabel}`);

  const meta: Metadata = {
    title,
    description,
    alternates: languageAlternates(`/conditions/${params.condition}/${params.city}/${params.area}`, "en", hasHindi(city.state) && !!hiCondition(params.condition, await getCmsConditionNames())),
    openGraph: { title, description, url: `/conditions/${params.condition}/${params.city}/${params.area}`, images: DEFAULT_OG_IMAGES },
    ...robotsForArea(listed, filterDoctorsByLocation(filterDoctorsByCondition(doctors, params.condition), { city: city.name, state: city.state })),
  };
  return withPageText(meta, await getPageText(`/conditions/${params.condition}/${params.city}/${params.area}`));
}

export default async function ConditionCityAreaPage({ params }: PageProps) {
  const pageText = await getPageText(`/conditions/${params.condition}/${params.city}/${params.area}`);
  const city = await findCity(params.city);
  if (!city) notFound();
  const cityLabel = placeLabel(city.name);

  const areaName = unslugify(params.area);

  // Server-fetched + pre-filtered so this page ships real doctor content in the
  // raw HTML — see src/lib/api/server.ts's getAllDoctors.
  const [{ doctors }, names] = await Promise.all([getAllDoctors(), getCmsConditionNames()]);
  const focus = resolveFocusArea(doctors, params.condition);
  const conditionName = focus.label;
  const conditionMatched = filterDoctorsByCondition(doctors, params.condition);
  const initialDoctors = filterDoctorsByLocation(conditionMatched, {
    city: city.name,
    state: city.state,
    area: areaName,
  });

  const faqs = buildFocusAreaFaq(focus, `${areaName}, ${cityLabel}`, initialDoctors);

  // No /conditions/{condition} or /conditions/{condition}/{city} link here for the condition/
  // city segments — city HAS a real page (.../{condition}/{city}), so it's linked; the
  // condition-only segment still has no index route, so it stays a label, not a link.
  const hinglish = hinglishNames(params.condition, names);

  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: conditionName },
    { label: city.name, href: `/conditions/${params.condition}/${city.id}` },
    { label: areaName },
  ];
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": SITE_URL },
      { "@type": "ListItem", "position": 2, "name": `${conditionName} in ${cityLabel}`, "item": `${SITE_URL}/conditions/${params.condition}/${city.id}` },
      { "@type": "ListItem", "position": 3, "name": areaName, "item": `${SITE_URL}/conditions/${params.condition}/${city.id}/${params.area}` },
    ],
  };

  return (
    <>
      {!pageText?.faq.length && faqs.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(doctorFaqSchema(faqs)) }} />
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <ListingPage
        crumbs={breadcrumbItems}
        heading={focusAreaHeading(focus, `${areaName}, ${cityLabel}`)}
        summary={summaryEn({ one: focus.isRole ? midSentence(focus.label) : `doctor for ${midSentence(focus.label)}`, many: focus.isRole ? midSentence(focus.plural) : `doctors for ${midSentence(focus.label)}`, where: `${areaName}, ${cityLabel}`, doctors: initialDoctors })}
        doctors={initialDoctors}
        nearest={{ heading: "Nearest doctors for this", doctors: nearestDoctors(conditionMatched, city) }}
        groups={[{ title: "All of the town", links: [{ label: focusAreaHeading(focus, cityLabel), href: `/conditions/${params.condition}/${city.id}` }] }]}
        language={hasHindi(city.state) && hiCondition(params.condition, names) ? { label: "हिन्दी में पढ़ें", href: hiPath(`/conditions/${params.condition}/${params.city}/${params.area}`), lang: "hi" } : undefined}
      >
        {pageText && <Boxed><CmsPageTextSection text={pageText} /></Boxed>}
        {!pageText?.faq.length && <Questions faqs={faqs} />}
        {hinglish.length > 0 && <p className="text-sm text-dd-dim">People also search for it as {hinglish.join(", ")}.</p>}
      </ListingPage>
    </>
  );
}
