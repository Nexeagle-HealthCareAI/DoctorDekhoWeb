import type { Metadata } from "next";
import { getPageText, withPageText } from "@/lib/cms/site";
import { notFound } from "next/navigation";
import HomeClient from "@/app/home-client";
import HospitalPageViewTracker from "@/components/patient/HospitalPageViewTracker";
import { getAllDoctors } from "@/lib/api/server";
import { filterDoctorsByHospital } from "@/lib/filters/doctorLocation";
import { cityId, type Doctor } from "@/data/patient";
import { SITE_URL } from "@/lib/site";
import { descriptions, titles } from "@/lib/seo/titles";
import PageBreadcrumb from "@/components/patient/PageBreadcrumb";
import ConditionFaqSection from "@/components/patient/ConditionFaqSection";
import { buildHospitalFaq } from "@/lib/seo/hospitalFaq";
import { hospitalMapUrl } from "@/lib/seo/doctorEntity";
import { doctorFaqSchema } from "@/lib/seo/doctorFaq";
import { jsonLdString } from "@/lib/health-wiki/seo";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/openGraph";

export const revalidate = 3600;

interface PageProps {
  params: { hospital: string };
}

function slugify(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

// Title-cases every word, which mangles acronym hospital names (e.g. "AIIMS" -> "Aiims") — this
// is only a last-resort fallback for when no real hospitalName can be found in the doctor data
// (e.g. at generateStaticParams time before any doctor filter has run); resolveHospitalName()
// below prefers the actual display name whenever it's available.
function unslugify(slug: string) {
  return slug.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

/** Prefer the hospital's real display name (as entered on its own profile) over an
 * unslugify() guess, which can't reconstruct acronyms/casing lost by slugification. */
function resolveHospitalName(slug: string, doctors: Doctor[]): string {
  const match = doctors.find((d) => d.hospitalName && slugify(d.hospitalName) === slug);
  // Trimmed: a stray space typed into the name would otherwise show up as "Sparsh Hospital , Kishanganj".
  return match?.hospitalName?.trim() || unslugify(slug);
}

export async function generateStaticParams() {
  const { doctors } = await getAllDoctors();

  const hospitalSet = new Set<string>();
  for (const d of doctors) {
    if (d.hospitalName) {
      hospitalSet.add(slugify(d.hospitalName));
    }
  }

  return Array.from(hospitalSet).map(hospital => ({ hospital }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { doctors } = await getAllDoctors();
  const hospitalName = resolveHospitalName(params.hospital, doctors);

  const city = filterDoctorsByHospital(doctors, params.hospital)[0]?.city?.trim() || undefined;
  const title = titles.hospital(hospitalName, city);
  const description = descriptions.hospital(hospitalName, city);

  const meta: Metadata = {
    title,
    description,
    alternates: { canonical: `/hospitals/${params.hospital}` },
    openGraph: { title, description, url: `/hospitals/${params.hospital}`, images: DEFAULT_OG_IMAGES },
  };
  return withPageText(meta, await getPageText(`/hospitals/${params.hospital}`));
}

export default async function HospitalPage({ params }: PageProps) {
  // Server-fetched + pre-filtered so this page ships real doctor content in the
  // raw HTML — see src/lib/api/server.ts's getAllDoctors.
  const { doctors } = await getAllDoctors();
  const hospitalName = resolveHospitalName(params.hospital, doctors);
  const initialDoctors = filterDoctorsByHospital(doctors, params.hospital);

  // All doctors filtered to this hospital share one real-world location — use
  // the first as the source of truth for the clinic's own address/geo, rather
  // than NexEagle's HQ (see NEX-7 acceptance criteria).
  const locationSource = initialDoctors[0];

  const hospitalUrl = `${SITE_URL}/hospitals/${params.hospital}`;
  const clinicSchema = locationSource
    ? {
        "@context": "https://schema.org",
        "@type": "MedicalClinic",
        // The same id the doctor pages give this hospital (see hospitalEntityFields), so the two describe one entity.
        "@id": `${hospitalUrl}#hospital`,
        url: hospitalUrl,
        name: hospitalName,
        telephone: locationSource.hospitalPhone || undefined,
        address: {
          "@type": "PostalAddress",
          streetAddress: locationSource.address || undefined,
          addressLocality: locationSource.city || undefined,
          addressRegion: locationSource.state || undefined,
          postalCode: locationSource.pincode || undefined,
          addressCountry: "IN",
        },
        ...(locationSource.latitude != null && locationSource.longitude != null
          ? {
              geo: {
                "@type": "GeoCoordinates",
                latitude: locationSource.latitude.toString(),
                longitude: locationSource.longitude.toString(),
              },
              hasMap: hospitalMapUrl(locationSource) ?? undefined,
            }
          : {}),
      }
    : null;

  const faqs = buildHospitalFaq({ name: hospitalName, doctors: initialDoctors });

  const hospitalCity = locationSource?.city?.trim();
  // Same words as the page title ("Doctors at Sparsh Hospital, Kishanganj").
  const pageHeading = `Doctors at ${hospitalName}${hospitalCity ? `, ${hospitalCity}` : ""}`;
  const hospitalCityId = hospitalCity && locationSource?.state ? cityId(hospitalCity, locationSource.state) : undefined;

  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: "Hospitals", href: "/hospitals" },
    { label: hospitalName },
  ];
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": SITE_URL },
      { "@type": "ListItem", "position": 2, "name": "Hospitals", "item": `${SITE_URL}/hospitals` },
      { "@type": "ListItem", "position": 3, "name": hospitalName, "item": `${SITE_URL}/hospitals/${params.hospital}` },
    ],
  };

  return (
    <>
      {clinicSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(clinicSchema) }}
        />
      )}
      {faqs.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(doctorFaqSchema(faqs)) }} />
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      {/* Not initialQuery={hospitalName}: the free-text search filter matches doctor
          name/specialty/focusAreas, never hospitalName, so seeding it here would
          silently filter the correctly hospital-scoped initialDoctors back to zero. */}
      <HospitalPageViewTracker hospitalId={locationSource?.hospitalId} />
      <HomeClient
        // The page is about one hospital: say so in the heading, and show that hospital's own town rather than
        // whichever town the visitor's location resolves to (a Kishanganj hospital was headed "Purnea").
        pageHeading={pageHeading}
        initialCityId={hospitalCityId}
        initialDoctors={initialDoctors}
        breadcrumb={<PageBreadcrumb items={breadcrumbItems} />}
        guide={<ConditionFaqSection title={`Common questions about ${hospitalName}`} faqs={faqs} />}
      />
    </>
  );
}
