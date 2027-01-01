import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findCity, getCmsConditionNames, getPageText, withPageText } from "@/lib/cms/site";
import { CITIES, AREAS_BY_CITY } from "@/data/patient";
import ListingPage from "@/components/patient/ListingPage";
import { Boxed } from "@/components/patient/ListingBox";
import { nearestDoctors, summaryHi } from "@/lib/seo/listing";
import { getAllDoctors } from "@/lib/api/server";
import { filterDoctorsByCondition, filterDoctorsByLocation } from "@/lib/filters/doctorLocation";
import { robotsForArea } from "@/lib/seo/indexing";
import HindiGuideSection from "@/components/patient/HindiGuideSection";
import { breadcrumbSchema, jsonLd } from "@/lib/seo/breadcrumbs";
import {
  HI_HOME, hasHindi, hiCondition, hiConditionGuide, hinglishNames, hiDescriptions, hiHeadings, hiPath, hiPlace, hiTitles, languageAlternates,
} from "@/lib/seo/hindi";

// Hindi version of /conditions/{condition}/{city}/{area}.

export const revalidate = 3600;

interface PageProps { params: { condition: string; city: string; area: string } }

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const unslugify = (slug: string) => slug.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

export async function generateStaticParams() {
  const [{ doctors }, names] = await Promise.all([getAllDoctors(), getCmsConditionNames()]);
  const conditions = new Set(doctors.flatMap((d) => d.focusAreas.map(slugify)).filter((c) => hiCondition(c, names)));
  return Array.from(conditions).flatMap((condition) => CITIES.filter((c) => hasHindi(c.state))
    .flatMap((c) => (AREAS_BY_CITY[c.id] || []).map((a) => ({ condition, city: c.id, area: slugify(a) }))));
}

async function load(params: PageProps["params"]) {
  const names = await getCmsConditionNames();
  const name = hiCondition(params.condition, names);
  const city = await findCity(params.city);
  if (!name || !city || !hasHindi(city.state)) return null;
  const areaName = unslugify(params.area);
  const { doctors } = await getAllDoctors();
  const listed = filterDoctorsByLocation(filterDoctorsByCondition(doctors, params.condition), { city: city.name, state: city.state, area: areaName });
  return { name, city, listed, pool: filterDoctorsByCondition(doctors, params.condition), town: filterDoctorsByLocation(filterDoctorsByCondition(doctors, params.condition), { city: city.name, state: city.state }), place: hiPlace(city.name), area: hiPlace(areaName), hinglish: hinglishNames(params.condition, names) };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const x = await load(params);
  if (!x) return { title: "Not Found" };
  const path = `/conditions/${params.condition}/${params.city}/${params.area}`;
  const title = hiTitles.conditionArea(x.name, x.area, x.place);
  const description = hiDescriptions.condition(x.name, `${x.area}, ${x.place}`);
  const meta: Metadata = {
    title,
    description,
    alternates: languageAlternates(path, "hi", true),
    openGraph: { title, description, url: hiPath(path), locale: "hi_IN" },
    ...robotsForArea(x.listed, x.town),
  };
  return withPageText(meta, await getPageText(hiPath(path)));
}

export default async function HindiConditionAreaPage({ params }: PageProps) {
  const x = await load(params);
  if (!x) notFound();
  const path = `/conditions/${params.condition}/${params.city}/${params.area}`;
  const pageText = await getPageText(hiPath(path));
  const crumbs = [
    { label: HI_HOME, href: "/hi" },
    { label: x.name },
    { label: x.place, href: hiPath(`/conditions/${params.condition}/${params.city}`) },
    { label: x.area },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema([crumbs[0], crumbs[2], crumbs[3]], hiPath(path))) }} />
      <ListingPage
        crumbs={crumbs}
        heading={hiHeadings.conditionArea(x.name, x.area, x.place)}
        summary={summaryHi(`${x.area}, ${x.place}`, x.listed)}
        doctors={x.listed}
        nearest={{ heading: "सबसे पास के डॉक्टर", doctors: nearestDoctors(x.pool, x.city) }}
        groups={[{ title: "पूरा शहर", links: [{ label: `${x.place} में ${x.name} के डॉक्टर`, href: hiPath(`/conditions/${params.condition}/${x.city.id}`) }] }]}
        language={{ label: "English", href: path, lang: "en" }}
      >
        <Boxed><HindiGuideSection guide={hiConditionGuide(x.name, x.listed.length, `${x.area}, ${x.place}`, x.hinglish)} cms={pageText} /></Boxed>
      </ListingPage>
    </>
  );
}
