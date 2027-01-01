import type { Metadata } from "next";
import { hasHindi, hiPath, languageAlternates } from "@/lib/seo/hindi";
import { findCity, getPageText, withPageText } from "@/lib/cms/site";
import CmsPageTextSection from "@/components/patient/CmsPageTextSection";
import { notFound } from "next/navigation";
import { specialties, CITIES, AREAS_BY_CITY } from "@/data/patient";
import ListingPage from "@/components/patient/ListingPage";
import { Boxed, Questions } from "@/components/patient/ListingBox";
import { midSentence, nearestDoctors, summaryEn } from "@/lib/seo/listing";
import { getAllDoctors } from "@/lib/api/server";
import { filterDoctorsByLocation } from "@/lib/filters/doctorLocation";
import { SITE_URL } from "@/lib/site";
import { placeLabel } from "@/lib/seo/placeAliases";
import { robotsForArea } from "@/lib/seo/indexing";
import { descriptions, doctorLabel, doctorLabelPlural, titles } from "@/lib/seo/titles";
import { buildSpecialtyAreaFaq } from "@/lib/seo/conditionCityFaq";
import { doctorFaqSchema } from "@/lib/seo/doctorFaq";
import { jsonLdString } from "@/lib/health-wiki/seo";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/openGraph";

export const revalidate = 3600;

interface PageProps {
  params: { specialty: string; city: string; area: string };
}

function unslugify(slug: string) {
  return slug.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

export async function generateStaticParams() {
  const params: { specialty: string; city: string; area: string }[] = [];
  for (const s of specialties) {
    for (const c of CITIES) {
      const areas = AREAS_BY_CITY[c.id] || [];
      for (const a of areas) {
        params.push({
          specialty: s.id,
          city: c.id,
          area: a.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
        });
      }
    }
  }
  return params;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const specialty = specialties.find((s) => s.id === params.specialty);
  const city = await findCity(params.city);
  if (!specialty || !city) return { title: "Not Found" };
  const cityLabel = placeLabel(city.name);
  const label = doctorLabel(specialty.id, specialty.name);
  const plural = doctorLabelPlural(specialty.id, specialty.name);

  const areaName = unslugify(params.area);
  const { doctors } = await getAllDoctors();
  const listed = filterDoctorsByLocation(doctors, { specialtyId: specialty.id, city: city.name, state: city.state, area: areaName });
  const title = titles.specialtyArea(label, areaName, cityLabel);
  const description = descriptions.specialty(plural, `${areaName}, ${cityLabel}`);

  const meta: Metadata = {
    title,
    description,
    alternates: languageAlternates(`/specialties/${params.specialty}/${params.city}/${params.area}`, "en", hasHindi(city.state)),
    openGraph: { title, description, url: `/specialties/${params.specialty}/${params.city}/${params.area}`, images: DEFAULT_OG_IMAGES },
    ...robotsForArea(listed, filterDoctorsByLocation(doctors, { specialtyId: specialty.id, city: city.name, state: city.state })),
  };
  return withPageText(meta, await getPageText(`/specialties/${params.specialty}/${params.city}/${params.area}`));
}

export default async function SpecialtyCityAreaPage({ params }: PageProps) {
  const pageText = await getPageText(`/specialties/${params.specialty}/${params.city}/${params.area}`);
  const specialty = specialties.find((s) => s.id === params.specialty);
  const city = await findCity(params.city);
  if (!specialty || !city) notFound();
  const cityLabel = placeLabel(city.name);
  const plural = doctorLabelPlural(specialty.id, specialty.name);

  const areaName = unslugify(params.area);

  // Server-fetched + pre-filtered so this page ships real doctor content in the
  // raw HTML — see src/lib/api/server.ts's getAllDoctors.
  const { doctors } = await getAllDoctors();
  const initialDoctors = filterDoctorsByLocation(doctors, {
    specialtyId: specialty.id,
    city: city.name,
    state: city.state,
    area: areaName,
  });

  const faqs = buildSpecialtyAreaFaq({ specialty: doctorLabel(specialty.id, specialty.name), plural, where: `${areaName}, ${cityLabel}`, doctors: initialDoctors });

  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: `${plural}`, href: `/specialties/${specialty.id}` },
    { label: city.name, href: `/specialties/${specialty.id}/${city.id}` },
    { label: areaName },
  ];
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": SITE_URL },
      { "@type": "ListItem", "position": 2, "name": `${plural}`, "item": `${SITE_URL}/specialties/${specialty.id}` },
      { "@type": "ListItem", "position": 3, "name": city.name, "item": `${SITE_URL}/specialties/${specialty.id}/${city.id}` },
      { "@type": "ListItem", "position": 4, "name": areaName, "item": `${SITE_URL}/specialties/${specialty.id}/${city.id}/${params.area}` },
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
        heading={`${plural} in ${areaName}, ${cityLabel}`}
        summary={summaryEn({ one: midSentence(doctorLabel(specialty.id, specialty.name)), many: midSentence(plural), where: `${areaName}, ${cityLabel}`, doctors: initialDoctors })}
        doctors={initialDoctors}
        nearest={{ heading: `Nearest ${midSentence(plural)}`, doctors: nearestDoctors(filterDoctorsByLocation(doctors, { specialtyId: specialty.id }), city) }}
        groups={[{ title: "All of the town", links: [{ label: `${plural} in ${cityLabel}`, href: `/specialties/${specialty.id}/${city.id}` }] }]}
        language={hasHindi(city.state) ? { label: "हिन्दी में पढ़ें", href: hiPath(`/specialties/${params.specialty}/${params.city}/${params.area}`), lang: "hi" } : undefined}
      >
        {pageText && <Boxed><CmsPageTextSection text={pageText} /></Boxed>}
        {!pageText?.faq.length && <Questions faqs={faqs} />}
      </ListingPage>
    </>
  );
}
