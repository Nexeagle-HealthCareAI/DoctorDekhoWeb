import type { Metadata } from "next";
import { hasHindi, hiCondition, hinglishNames, languageAlternates } from "@/lib/seo/hindi";
import { findCity, getCmsConditionNames, getPageText, withPageText } from "@/lib/cms/site";
import CmsPageTextSection from "@/components/patient/CmsPageTextSection";
import { notFound } from "next/navigation";
import { CITIES, specialties } from "@/data/patient";
import HomeClient from "@/app/home-client";
import { getAllDoctors } from "@/lib/api/server";
import { filterDoctorsByCondition, filterDoctorsByLocation } from "@/lib/filters/doctorLocation";
import { SITE_URL } from "@/lib/site";
import { placeLabel } from "@/lib/seo/placeAliases";
import { robotsWhenEmpty } from "@/lib/seo/indexing";
import { descriptions, titles } from "@/lib/seo/titles";
import PageBreadcrumb from "@/components/patient/PageBreadcrumb";
import ConditionFaqSection from "@/components/patient/ConditionFaqSection";
import { buildFocusAreaFaq, focusAreaDescription, focusAreaHeading, focusAreaTitleCity, resolveFocusArea } from "@/lib/seo/focusArea";
import { doctorFaqSchema } from "@/lib/seo/doctorFaq";
import { getPublishedArticles } from "@/lib/health-wiki/server";
import { articleForListing } from "@/lib/health-wiki/conditionSpecialty";
import { jsonLdString } from "@/lib/health-wiki/seo";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/openGraph";

export const revalidate = 3600;

interface PageProps {
  params: { condition: string; city: string };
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

  const params: { condition: string; city: string }[] = [];
  for (const cond of Array.from(conditionSet)) {
    for (const c of CITIES) {
      params.push({ condition: cond, city: c.id });
    }
  }
  return params;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const city = await findCity(params.city);
  if (!city) return { title: "Not Found" };
  const cityLabel = placeLabel(city.name);

  const { doctors } = await getAllDoctors();
  const focus = resolveFocusArea(doctors, params.condition);
  const listed = filterDoctorsByLocation(filterDoctorsByCondition(doctors, params.condition), { city: city.name, state: city.state });
  const title = focusAreaTitleCity(focus, cityLabel, city.state);
  const description = focusAreaDescription(focus, `${cityLabel}, ${city.state}`);

  const meta: Metadata = {
    title,
    description,
    alternates: languageAlternates(`/conditions/${params.condition}/${params.city}`, "en", hasHindi(city.state) && !!hiCondition(params.condition, await getCmsConditionNames())),
    openGraph: { title, description, url: `/conditions/${params.condition}/${params.city}`, images: DEFAULT_OG_IMAGES },
    ...robotsWhenEmpty(listed.length),
  };
  return withPageText(meta, await getPageText(`/conditions/${params.condition}/${params.city}`));
}

export default async function ConditionCityPage({ params }: PageProps) {
  const pageText = await getPageText(`/conditions/${params.condition}/${params.city}`);
  const city = await findCity(params.city);
  if (!city) notFound();
  const cityLabel = placeLabel(city.name);

  // The text search below keeps the address's own spelling (that is what the doctors' records say); every other
  // word on the page uses the corrected name.
  const searchText = unslugify(params.condition);

  // Server-fetched + pre-filtered so this page ships real doctor content in the
  // raw HTML — see src/lib/api/server.ts's getAllDoctors.
  const [{ doctors }, names] = await Promise.all([getAllDoctors(), getCmsConditionNames()]);
  const focus = resolveFocusArea(doctors, params.condition);
  const conditionName = focus.label;
  const conditionMatched = filterDoctorsByCondition(doctors, params.condition);
  const initialDoctors = filterDoctorsByLocation(conditionMatched, {
    city: city.name,
    state: city.state,
  });

  const faqs = buildFocusAreaFaq(focus, `${cityLabel}, ${city.state}`, initialDoctors);

  // A Health Wiki article written for this condition, when one is published. A read failure just means no link.
  let article: { href: string; title: string } | null = null;
  try {
    article = articleForListing({
      articles: await getPublishedArticles(),
      specialtyIds: Array.from(new Set(initialDoctors.map((d) => d.specialtyId))),
      knownSpecialtyIds: specialties.map((s) => s.id),
      conditionSlug: params.condition,
    });
  } catch {
    article = null;
  }

  // No /conditions/{condition} index route exists (only .../{city} and .../{city}/{area} are
  // real pages) — so unlike the specialty breadcrumb, the condition segment here isn't a link,
  // just a label, to avoid creating another 404'd breadcrumb entry.
  const hinglish = hinglishNames(params.condition, names);

  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: conditionName },
    { label: city.name },
  ];
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": SITE_URL },
      { "@type": "ListItem", "position": 2, "name": `${conditionName} in ${cityLabel}`, "item": `${SITE_URL}/conditions/${params.condition}/${city.id}` },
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
      <HomeClient
        initialQuery={searchText}
        initialCityId={city.id}
        pageHeading={focusAreaHeading(focus, `${cityLabel}, ${city.state}`)}
        initialDoctors={initialDoctors}
        breadcrumb={<PageBreadcrumb items={breadcrumbItems} />}
        guide={
          <>
            {pageText && <CmsPageTextSection text={pageText} />}
            {hinglish.length > 0 && (
              <p className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 text-sm text-slate-600">People also search for it as {hinglish.join(", ")}.</p>
            )}
            {!pageText?.faq.length && <ConditionFaqSection title={`Questions about ${conditionName.toLowerCase()} in ${cityLabel}`} faqs={faqs} article={article} />}
          </>
        }
      />
    </>
  );
}
