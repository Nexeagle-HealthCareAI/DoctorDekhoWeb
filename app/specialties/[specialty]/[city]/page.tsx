import type { Metadata } from "next";
import { hasHindi, languageAlternates } from "@/lib/seo/hindi";
import { getPageText, withPageText } from "@/lib/cms/site";
import CmsPageTextSection from "@/components/patient/CmsPageTextSection";
import { notFound } from "next/navigation";
import { specialties, CITIES, resolveCity, uniqueDoctorSlugs } from "@/data/patient";
import ListingPage from "@/components/patient/ListingPage";
import { Boxed, Questions } from "@/components/patient/ListingBox";
import { areaLinks, midSentence, nearestDoctors, summaryEn } from "@/lib/seo/listing";
import { getAllDoctors } from "@/lib/api/server";
import { filterDoctorsByLocation } from "@/lib/filters/doctorLocation";
import { SITE_URL } from "@/lib/site";
import { placeLabel } from "@/lib/seo/placeAliases";
import { robotsWhenEmpty } from "@/lib/seo/indexing";
import { descriptions, doctorLabel, doctorLabelPlural, titles } from "@/lib/seo/titles";
import { specialtyCityKeywords } from "@/lib/seo/keywords";
import { localGuide } from "@/data/seo/localGuides";
import LocalGuideSection from "@/components/patient/LocalGuideSection";
import { getPublishedArticles } from "@/lib/health-wiki/server";
import { articleForListing, specialtyIdForCondition } from "@/lib/health-wiki/conditionSpecialty";
import { buildSpecialtyAreaFaq } from "@/lib/seo/conditionCityFaq";
import { doctorFaqSchema, type FaqItem } from "@/lib/seo/doctorFaq";
import { jsonLdString } from "@/lib/health-wiki/seo";
import MoreDoctorsNearby from "@/components/patient/unclaimed/MoreDoctorsNearby";
import { getUnclaimedDoctors, type UnclaimedDoctor } from "@/lib/api/unclaimed";
import { specialtyIdForCategory } from "@/lib/api/mappers";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/openGraph";
import { doctorListSchema, relatedLinks } from "@/lib/seo/specialtyListing";
import { articlePath } from "@/lib/health-wiki/seo";
import { specialtiesInTown, townsForSpecialty } from "@/lib/seo/hubLinks";
import { getHubData } from "@/lib/seo/hubLinks.server";
import { hiPath } from "@/lib/seo/hindi";

/** Published unclaimed doctors of this specialty sitting in this town. */
async function unclaimedHere(specialtyId: string, city: string): Promise<UnclaimedDoctor[]> {
  const { items } = await getUnclaimedDoctors({ city, pageSize: 50 });
  return items.filter((d) => specialtyIdForCategory(d.specialtyCategory) === specialtyId);
}

export const revalidate = 3600;

interface PageProps {
  params: { specialty: string; city: string };
}

export async function generateStaticParams() {
  const params: { specialty: string; city: string }[] = [];
  for (const s of specialties) {
    for (const c of CITIES) {
      params.push({ specialty: s.id, city: c.id });
    }
  }
  return params;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const specialty = specialties.find((s) => s.id === params.specialty);
  // Falls back to live doctor records when the city isn't in the curated CITIES list — a new
  // city only gets a page once a doctor from there actually exists, see resolveCity().
  const { doctors: metaDoctors } = await getAllDoctors();
  const city = resolveCity(params.city, metaDoctors);
  if (!specialty || !city) return { title: "Not Found" };
  const cityLabel = placeLabel(city.name);
  const label = doctorLabel(specialty.id, specialty.name);
  const plural = doctorLabelPlural(specialty.id, specialty.name);

  const listed = filterDoctorsByLocation(metaDoctors, { specialtyId: specialty.id, city: city.name, state: city.state });

  const title = titles.specialtyCity(label, cityLabel, city.state);
  const description = descriptions.specialty(plural, `${cityLabel}, ${city.state}`);

  const meta: Metadata = {
    title,
    description,
    keywords: specialtyCityKeywords(label, specialty.name, city.name),
    alternates: languageAlternates(`/specialties/${params.specialty}/${params.city}`, "en", hasHindi(city.state)),
    openGraph: { title, description, url: `/specialties/${params.specialty}/${params.city}`, images: DEFAULT_OG_IMAGES },
    // A page with only unclaimed doctors still has doctors on it, so it can be found in search.
    ...robotsWhenEmpty(listed.length + (await unclaimedHere(specialty.id, city.name)).length),
  };
  return withPageText(meta, await getPageText(`/specialties/${params.specialty}/${params.city}`));
}

export default async function SpecialtyCityPage({ params }: PageProps) {
  const pageText = await getPageText(`/specialties/${params.specialty}/${params.city}`);
  const specialty = specialties.find((s) => s.id === params.specialty);

  // Server-fetched + pre-filtered so this page ships real doctor content in the
  // raw HTML — see src/lib/api/server.ts's getAllDoctors.
  const { doctors } = await getAllDoctors();
  // Resolves against real doctor records too, not just the curated CITIES list, so a city
  // gains a working page as soon as a doctor from there is onboarded — no code change or
  // redeploy needed to add e.g. Siliguri once a Siliguri doctor exists in the API.
  const city = resolveCity(params.city, doctors);
  if (!specialty || !city) notFound();
  const cityLabel = placeLabel(city.name);
  const plural = doctorLabelPlural(specialty.id, specialty.name);

  const initialDoctors = filterDoctorsByLocation(doctors, {
    specialtyId: specialty.id,
    city: city.name,
    state: city.state,
  });

  const guide = localGuide(specialty.id, city.id);
  const unclaimed = await unclaimedHere(specialty.id, city.name);

  // Answered from the doctors listed here. The written guide's own questions are shown by LocalGuideSection, so they join the markup.
  const dataFaqs = buildSpecialtyAreaFaq({ specialty: doctorLabel(specialty.id, specialty.name), plural, where: `${cityLabel}, ${city.state}`, doctors: initialDoctors });
  const faqs: FaqItem[] = [...dataFaqs, ...(guide?.faqs ?? [])];

  // Health Wiki articles for this speciality, when published. A read failure just means no link.
  let article: { href: string; title: string } | null = null;
  let moreGuides: { label: string; href: string }[] = [];
  try {
    const published = await getPublishedArticles();
    const known = specialties.map((s) => s.id);
    article = articleForListing({ articles: published, specialtyIds: [specialty.id], knownSpecialtyIds: known });
    moreGuides = published
      .filter((a) => specialtyIdForCondition(a.relatedConditionSlug, known) === specialty.id && articlePath(a) !== article?.href)
      .slice(0, 4)
      .map((a) => ({ label: a.title, href: articlePath(a) }));
  } catch {
    article = null;
  }

  const related = relatedLinks({ doctors: initialDoctors, cityId: city.id });
  const hub = await getHubData();
  const groups = [
    { title: "By area", links: await areaLinks({ doctors: initialDoctors, city, base: `/specialties/${specialty.id}/${city.id}` }) },
    { title: `Other doctors in ${city.name}`, links: specialtiesInTown(hub, city, specialty.id).map((s) => ({ label: doctorLabelPlural(s.id, s.name), href: `/specialties/${s.id}/${city.id}` })) },
    { title: `${plural} in other towns`, links: townsForSpecialty(hub, specialty.id).filter((c) => c.id !== city.id).map((c) => ({ label: placeLabel(c.name), href: `/specialties/${specialty.id}/${c.id}` })) },
    { title: `Also in ${city.name}`, links: related.conditions },
    { title: "Hospitals", links: related.hospitals },
    { title: "Health guides", links: moreGuides },
  ];
  const hindiPair = hasHindi(city.state) ? { label: "हिन्दी में पढ़ें", href: hiPath(`/specialties/${specialty.id}/${city.id}`), lang: "hi" } : undefined;
  const listSchema = doctorListSchema({ name: `${plural} in ${cityLabel}, ${city.state}`, doctors: initialDoctors, slugs: uniqueDoctorSlugs(doctors), siteUrl: SITE_URL });

  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: `${plural}`, href: `/specialties/${specialty.id}` },
    { label: city.name },
  ];
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": SITE_URL },
      { "@type": "ListItem", "position": 2, "name": `${plural}`, "item": `${SITE_URL}/specialties/${specialty.id}` },
      { "@type": "ListItem", "position": 3, "name": city.name, "item": `${SITE_URL}/specialties/${specialty.id}/${city.id}` },
    ],
  };

  return (
    <>
      {!pageText?.faq.length && faqs.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(doctorFaqSchema(faqs)) }} />
      )}
      {listSchema && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(listSchema) }} />}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <ListingPage
        crumbs={breadcrumbItems}
        heading={`${plural} in ${cityLabel}`}
        summary={summaryEn({ one: midSentence(doctorLabel(specialty.id, specialty.name)), many: midSentence(plural), where: cityLabel, doctors: initialDoctors })}
        doctors={initialDoctors}
        nearest={{ heading: `Nearest ${midSentence(plural)}`, doctors: nearestDoctors(filterDoctorsByLocation(doctors, { specialtyId: specialty.id }), city) }}
        more={<MoreDoctorsNearby doctors={unclaimed} heading={initialDoctors.length > 0 ? "More doctors nearby" : `${plural} in ${cityLabel}`} />}
        groups={groups}
        language={hindiPair}
      >
        {pageText && <Boxed><CmsPageTextSection text={pageText} /></Boxed>}
        {!pageText?.faq.length && <Questions faqs={dataFaqs} article={article} />}
        {guide && <Boxed><LocalGuideSection guide={guide} /></Boxed>}
      </ListingPage>
    </>
  );
}
