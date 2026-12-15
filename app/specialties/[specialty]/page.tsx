import type { Metadata } from "next";
import { hiPath, languageAlternates } from "@/lib/seo/hindi";
import RelatedLinksSection from "@/components/patient/RelatedLinksSection";
import { placeLabel } from "@/lib/seo/placeAliases";
import { townsForSpecialty } from "@/lib/seo/hubLinks";
import { getHubData } from "@/lib/seo/hubLinks.server";
import { notFound } from "next/navigation";
import { specialties } from "@/data/patient";
import HomeClient from "@/app/home-client";
import { getAllDoctors } from "@/lib/api/server";
import { filterDoctorsByLocation } from "@/lib/filters/doctorLocation";
import { SITE_URL } from "@/lib/site";
import { robotsWhenEmpty } from "@/lib/seo/indexing";
import { descriptions, doctorLabel, doctorLabelPlural, titles } from "@/lib/seo/titles";
import PageBreadcrumb from "@/components/patient/PageBreadcrumb";
import ConditionFaqSection from "@/components/patient/ConditionFaqSection";
import { getPublishedArticles } from "@/lib/health-wiki/server";
import { articleForListing } from "@/lib/health-wiki/conditionSpecialty";
import { buildSpecialtyAreaFaq } from "@/lib/seo/conditionCityFaq";
import { doctorFaqSchema, type FaqItem } from "@/lib/seo/doctorFaq";
import { jsonLdString } from "@/lib/health-wiki/seo";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/openGraph";

export const revalidate = 3600;

interface PageProps {
  params: { specialty: string };
}

export async function generateStaticParams() {
  return specialties.map((s) => ({
    specialty: s.id,
  }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const specialty = specialties.find((s) => s.id === params.specialty);
  if (!specialty) return { title: "Not Found" };
  const label = doctorLabel(specialty.id, specialty.name);
  const plural = doctorLabelPlural(specialty.id, specialty.name);

  const { doctors } = await getAllDoctors();
  const listed = filterDoctorsByLocation(doctors, { specialtyId: specialty.id });

  const title = titles.specialty(label);
  const description = descriptions.specialty(plural);

  return {
    title,
    description,
    alternates: languageAlternates(`/specialties/${params.specialty}`, "en", true),
    openGraph: { title, description, url: `/specialties/${params.specialty}`, images: DEFAULT_OG_IMAGES },
    ...robotsWhenEmpty(listed.length),
  };
}

export default async function SpecialtyPage({ params }: PageProps) {
  const specialty = specialties.find((s) => s.id === params.specialty);
  if (!specialty) notFound();
  const plural = doctorLabelPlural(specialty.id, specialty.name);

  // Server-fetched + pre-filtered so this page ships real doctor content in the
  // raw HTML — see src/lib/api/server.ts's getAllDoctors.
  const { doctors } = await getAllDoctors();
  const initialDoctors = filterDoctorsByLocation(doctors, { specialtyId: specialty.id });

  // What the speciality is (from its description), then answers from the doctors listed for it.
  const faqs: FaqItem[] = [
    {
      q: `What does a ${specialty.name} do?`,
      a: `A ${specialty.name} specializes in ${specialty.blurb.toLowerCase()}. They diagnose, treat, and help manage conditions related to this field.`,
    },
    ...buildSpecialtyAreaFaq({ specialty: doctorLabel(specialty.id, specialty.name), plural, where: "India", doctors: initialDoctors }),
  ];


  // A Health Wiki article for this speciality, when one is published. A read failure just means no link.
  let article: { href: string; title: string } | null = null;
  try {
    article = articleForListing({ articles: await getPublishedArticles(), specialtyIds: [specialty.id], knownSpecialtyIds: specialties.map((s) => s.id) });
  } catch {
    article = null;
  }

  // Every town where this speciality has a doctor, so each town page is a link away from here.
  const towns = townsForSpecialty(await getHubData(), specialty.id);
  const townGroups = [{ title: `${plural} by town`, links: towns.map((c) => ({ label: `${plural} in ${placeLabel(c.name)}`, href: `/specialties/${specialty.id}/${c.id}` })) }];

  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: `${plural}` },
  ];
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": SITE_URL },
      { "@type": "ListItem", "position": 2, "name": `${plural}`, "item": `${SITE_URL}/specialties/${specialty.id}` },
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
        initialSpecialtyId={specialty.id}
        pageHeading={`${plural} near you`}
        initialDoctors={initialDoctors}
        breadcrumb={<PageBreadcrumb items={breadcrumbItems} />}
        guide={
          <>
            <ConditionFaqSection title={`Common questions about ${plural}`} faqs={faqs} article={article} />
            <RelatedLinksSection groups={townGroups} language={{ label: "यह पेज हिंदी में देखें", href: hiPath(`/specialties/${specialty.id}`), lang: "hi" }} />
          </>
        }
      />
    </>
  );
}
