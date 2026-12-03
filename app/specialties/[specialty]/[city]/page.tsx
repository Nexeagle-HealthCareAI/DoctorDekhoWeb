import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { specialties, CITIES, resolveCity } from "@/data/patient";
import HomeClient from "@/app/home-client";
import { getAllDoctors } from "@/lib/api/server";
import { filterDoctorsByLocation } from "@/lib/filters/doctorLocation";
import { SITE_URL } from "@/lib/site";
import { placeLabel } from "@/lib/seo/placeAliases";
import { robotsWhenEmpty } from "@/lib/seo/indexing";
import { descriptions, doctorLabel, doctorLabelPlural, titles } from "@/lib/seo/titles";
import { specialtyCityKeywords } from "@/lib/seo/keywords";
import { localGuide } from "@/data/seo/localGuides";
import LocalGuideSection from "@/components/patient/LocalGuideSection";
import PageBreadcrumb from "@/components/patient/PageBreadcrumb";
import MoreDoctorsNearby from "@/components/patient/unclaimed/MoreDoctorsNearby";
import { getUnclaimedDoctors, type UnclaimedDoctor } from "@/lib/api/unclaimed";
import { specialtyIdForCategory } from "@/lib/api/mappers";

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

  return {
    title,
    description,
    keywords: specialtyCityKeywords(label, specialty.name, city.name),
    alternates: { canonical: `/specialties/${params.specialty}/${params.city}` },
    openGraph: { title, description, url: `/specialties/${params.specialty}/${params.city}` },
    // A page with only unclaimed doctors still has doctors on it, so it can be found in search.
    ...robotsWhenEmpty(listed.length + (await unclaimedHere(specialty.id, city.name)).length),
  };
}

export default async function SpecialtyCityPage({ params }: PageProps) {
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

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
      {
        "@type": "Question",
        "name": `What is the consultation fee for a ${specialty.name} in ${cityLabel}?`,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": `Consultation fees vary by doctor, experience, and hospital affiliation. NexEagle shows each ${specialty.name}'s actual fee upfront on their profile before you book, so there are no surprises.`
        }
      },
      {
        "@type": "Question",
        "name": `How do I choose between ${plural} in ${cityLabel}?`,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": `On NexEagle you can compare ${plural} in ${cityLabel} by experience, qualifications, fees, patient reviews and distance, and pick the one that suits your problem.`
        }
      },
      ...(guide?.faqs ?? []).map((f) => ({
        "@type": "Question",
        "name": f.q,
        "acceptedAnswer": { "@type": "Answer", "text": f.a },
      })),
    ]
  };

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
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <HomeClient
        initialSpecialtyId={specialty.id}
        initialCityId={city.id}
        pageHeading={`${plural} in ${cityLabel}, ${city.state}`}
        initialDoctors={initialDoctors}
        breadcrumb={<PageBreadcrumb items={breadcrumbItems} />}
        guide={guide ? <LocalGuideSection guide={guide} /> : undefined}
        moreDoctors={<MoreDoctorsNearby doctors={unclaimed} heading={initialDoctors.length > 0 ? "More doctors nearby" : `${plural} in ${cityLabel}`} />}
      />
    </>
  );
}
