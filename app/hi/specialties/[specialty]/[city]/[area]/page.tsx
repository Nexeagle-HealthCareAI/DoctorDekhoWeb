import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findCity, getPageText, withPageText } from "@/lib/cms/site";
import { specialties, CITIES, AREAS_BY_CITY } from "@/data/patient";
import ListingPage from "@/components/patient/ListingPage";
import { Boxed } from "@/components/patient/ListingBox";
import { nearestDoctors, summaryHi } from "@/lib/seo/listing";
import { getAllDoctors } from "@/lib/api/server";
import { filterDoctorsByLocation } from "@/lib/filters/doctorLocation";
import { robotsForArea } from "@/lib/seo/indexing";
import HindiGuideSection from "@/components/patient/HindiGuideSection";
import { breadcrumbSchema, jsonLd } from "@/lib/seo/breadcrumbs";
import {
  HI_HOME, hasHindi, hiDescriptions, hiDoctor, hiHeadings, hiPath, hiPlace, hiSpecialtyGuide, hiTitles, languageAlternates,
} from "@/lib/seo/hindi";

// Hindi version of /specialties/{specialty}/{city}/{area}.

export const revalidate = 3600;

interface PageProps { params: { specialty: string; city: string; area: string } }

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const unslugify = (slug: string) => slug.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

export async function generateStaticParams() {
  return specialties.flatMap((s) => CITIES.filter((c) => hasHindi(c.state))
    .flatMap((c) => (AREAS_BY_CITY[c.id] || []).map((a) => ({ specialty: s.id, city: c.id, area: slugify(a) }))));
}

async function load(params: PageProps["params"]) {
  const specialty = specialties.find((s) => s.id === params.specialty);
  const city = await findCity(params.city);
  if (!specialty || !city || !hasHindi(city.state)) return null;
  const areaName = unslugify(params.area);
  const { doctors } = await getAllDoctors();
  const listed = filterDoctorsByLocation(doctors, { specialtyId: specialty.id, city: city.name, state: city.state, area: areaName });
  return { specialty, city, listed, pool: filterDoctorsByLocation(doctors, { specialtyId: specialty.id }), town: filterDoctorsByLocation(doctors, { specialtyId: specialty.id, city: city.name, state: city.state }), doctor: hiDoctor(specialty.id, specialty.name), place: hiPlace(city.name), area: hiPlace(areaName) };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const x = await load(params);
  if (!x) return { title: "Not Found" };
  const path = `/specialties/${params.specialty}/${params.city}/${params.area}`;
  const title = hiTitles.specialtyArea(x.doctor, x.area, x.place);
  const description = hiDescriptions.specialty(x.doctor, `${x.area}, ${x.place}`);
  const meta: Metadata = {
    title,
    description,
    alternates: languageAlternates(path, "hi", true),
    openGraph: { title, description, url: hiPath(path), locale: "hi_IN" },
    ...robotsForArea(x.listed, x.town),
  };
  return withPageText(meta, await getPageText(hiPath(path)));
}

export default async function HindiSpecialtyAreaPage({ params }: PageProps) {
  const x = await load(params);
  if (!x) notFound();
  const path = `/specialties/${params.specialty}/${params.city}/${params.area}`;
  const pageText = await getPageText(hiPath(path));
  const crumbs = [
    { label: HI_HOME, href: "/hi" },
    { label: x.doctor.short, href: hiPath(`/specialties/${x.specialty.id}`) },
    { label: x.place, href: hiPath(`/specialties/${x.specialty.id}/${x.city.id}`) },
    { label: x.area },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema(crumbs, hiPath(path))) }} />
      <ListingPage
        crumbs={crumbs}
        heading={hiHeadings.specialtyArea(x.doctor, x.area, x.place)}
        summary={summaryHi(`${x.area}, ${x.place}`, x.listed)}
        doctors={x.listed}
        nearest={{ heading: "सबसे पास के डॉक्टर", doctors: nearestDoctors(x.pool, x.city) }}
        groups={[{ title: "पूरा शहर", links: [{ label: `${x.place} में ${x.doctor.short}`, href: hiPath(`/specialties/${x.specialty.id}/${x.city.id}`) }] }]}
        language={{ label: "English", href: path, lang: "en" }}
      >
        <Boxed><HindiGuideSection guide={hiSpecialtyGuide(x.doctor, x.listed.length, `${x.area}, ${x.place}`)} cms={pageText} /></Boxed>
      </ListingPage>
    </>
  );
}
