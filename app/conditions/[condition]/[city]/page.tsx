import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CITIES } from "@/data/patient";
import HomeClient from "@/app/home-client";
import { getAllDoctors } from "@/lib/api/server";
import { filterDoctorsByCondition, filterDoctorsByLocation } from "@/lib/filters/doctorLocation";
import { SITE_URL } from "@/lib/site";
import { placeLabel } from "@/lib/seo/placeAliases";
import { robotsWhenEmpty } from "@/lib/seo/indexing";
import { descriptions, titles } from "@/lib/seo/titles";
import PageBreadcrumb from "@/components/patient/PageBreadcrumb";
import ConditionFaqSection from "@/components/patient/ConditionFaqSection";
import { buildConditionCityFaq } from "@/lib/seo/conditionCityFaq";
import { doctorFaqSchema } from "@/lib/seo/doctorFaq";
import { getPublishedArticles } from "@/lib/health-wiki/server";
import { articlePath, jsonLdString } from "@/lib/health-wiki/seo";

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
  const city = CITIES.find((c) => c.id === params.city);
  if (!city) return { title: "Not Found" };
  const cityLabel = placeLabel(city.name);

  const conditionName = unslugify(params.condition);
  const { doctors } = await getAllDoctors();
  const listed = filterDoctorsByLocation(filterDoctorsByCondition(doctors, params.condition), { city: city.name, state: city.state });
  const title = titles.conditionCity(conditionName, cityLabel, city.state);
  const description = descriptions.condition(conditionName, `${cityLabel}, ${city.state}`);

  return {
    title,
    description,
    alternates: { canonical: `/conditions/${params.condition}/${params.city}` },
    openGraph: { title, description, url: `/conditions/${params.condition}/${params.city}` },
    ...robotsWhenEmpty(listed.length),
  };
}

export default async function ConditionCityPage({ params }: PageProps) {
  const city = CITIES.find((c) => c.id === params.city);
  if (!city) notFound();
  const cityLabel = placeLabel(city.name);

  const conditionName = unslugify(params.condition);

  // Server-fetched + pre-filtered so this page ships real doctor content in the
  // raw HTML — see src/lib/api/server.ts's getAllDoctors.
  const { doctors } = await getAllDoctors();
  const conditionMatched = filterDoctorsByCondition(doctors, params.condition);
  const initialDoctors = filterDoctorsByLocation(conditionMatched, {
    city: city.name,
    state: city.state,
  });

  const faqs = buildConditionCityFaq({ condition: conditionName, where: `${cityLabel}, ${city.state}`, doctors: initialDoctors });

  // A Health Wiki article written for this condition, when one is published. A read failure just means no link.
  let article: { href: string; title: string } | null = null;
  try {
    const match = (await getPublishedArticles()).find((a) => a.relatedConditionSlug === params.condition);
    if (match) article = { href: articlePath(match.slug), title: match.title };
  } catch {
    article = null;
  }

  // No /conditions/{condition} index route exists (only .../{city} and .../{city}/{area} are
  // real pages) — so unlike the specialty breadcrumb, the condition segment here isn't a link,
  // just a label, to avoid creating another 404'd breadcrumb entry.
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
      {faqs.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(doctorFaqSchema(faqs)) }} />
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <HomeClient
        initialQuery={conditionName}
        initialCityId={city.id}
        pageHeading={`Doctors for ${conditionName} in ${cityLabel}, ${city.state}`}
        initialDoctors={initialDoctors}
        breadcrumb={<PageBreadcrumb items={breadcrumbItems} />}
        guide={<ConditionFaqSection title={`Common questions: ${conditionName} in ${cityLabel}`} faqs={faqs} article={article} />}
      />
    </>
  );
}
