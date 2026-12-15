import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPageText, withPageText } from "@/lib/cms/site";
import { specialties, CITIES, resolveCity } from "@/data/patient";
import HomeClient from "@/app/home-client";
import { getAllDoctors } from "@/lib/api/server";
import { filterDoctorsByLocation } from "@/lib/filters/doctorLocation";
import { robotsWhenEmpty } from "@/lib/seo/indexing";
import PageBreadcrumb from "@/components/patient/PageBreadcrumb";
import HindiGuideSection from "@/components/patient/HindiGuideSection";
import MoreDoctorsNearby from "@/components/patient/unclaimed/MoreDoctorsNearby";
import { getUnclaimedDoctors, type UnclaimedDoctor } from "@/lib/api/unclaimed";
import { specialtyIdForCategory } from "@/lib/api/mappers";
import { breadcrumbSchema, jsonLd } from "@/lib/seo/breadcrumbs";
import RelatedLinksSection from "@/components/patient/RelatedLinksSection";
import { specialtiesInTown, townsForSpecialty } from "@/lib/seo/hubLinks";
import { getHubData } from "@/lib/seo/hubLinks.server";
import {
  HI_HOME, hasHindi, hiDescriptions, hiDoctor, hiHeadings, hiPath, hiPlace, hiSpecialtyGuide, hiState, hiTitles, languageAlternates,
} from "@/lib/seo/hindi";

// Hindi version of /specialties/{specialty}/{city}, for towns in Hindi-speaking states. Same doctors as the English
// page; its own Hindi title, heading, text and questions; linked to the English page with hreflang.

export const revalidate = 3600;

interface PageProps { params: { specialty: string; city: string } }

async function unclaimedHere(specialtyId: string, city: string): Promise<UnclaimedDoctor[]> {
  const { items } = await getUnclaimedDoctors({ city, pageSize: 50 });
  return items.filter((d) => specialtyIdForCategory(d.specialtyCategory) === specialtyId);
}

export async function generateStaticParams() {
  return specialties.flatMap((s) => CITIES.filter((c) => hasHindi(c.state)).map((c) => ({ specialty: s.id, city: c.id })));
}

async function load(params: PageProps["params"]) {
  const specialty = specialties.find((s) => s.id === params.specialty);
  const { doctors } = await getAllDoctors();
  const city = resolveCity(params.city, doctors);
  if (!specialty || !city || !hasHindi(city.state)) return null;
  const listed = filterDoctorsByLocation(doctors, { specialtyId: specialty.id, city: city.name, state: city.state });
  return { specialty, city, listed, doctor: hiDoctor(specialty.id, specialty.name), place: hiPlace(city.name), state: hiState(city.state) };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const x = await load(params);
  if (!x) return { title: "Not Found" };
  const path = `/specialties/${params.specialty}/${params.city}`;
  const title = hiTitles.specialtyCity(x.doctor, x.place);
  const description = hiDescriptions.specialty(x.doctor, `${x.place}, ${x.state}`);
  const meta: Metadata = {
    title,
    description,
    alternates: languageAlternates(path, "hi", true),
    openGraph: { title, description, url: hiPath(path), locale: "hi_IN" },
    ...robotsWhenEmpty(x.listed.length + (await unclaimedHere(x.specialty.id, x.city.name)).length),
  };
  return withPageText(meta, await getPageText(hiPath(path)));
}

export default async function HindiSpecialtyCityPage({ params }: PageProps) {
  const x = await load(params);
  if (!x) notFound();
  const path = `/specialties/${params.specialty}/${params.city}`;
  const pageText = await getPageText(hiPath(path));
  const unclaimed = await unclaimedHere(x.specialty.id, x.city.name);
  const guide = hiSpecialtyGuide(x.doctor, x.listed.length + unclaimed.length, x.place);
  const crumbs = [
    { label: HI_HOME, href: "/hi" },
    { label: x.doctor.short, href: hiPath(`/specialties/${x.specialty.id}`) },
    { label: x.place },
  ];
  // Hindi pages exist only for towns in Hindi-speaking states, so only those are linked.
  const hub = await getHubData();
  const hubGroups = [
    {
      title: `${x.place} में और डॉक्टर`,
      links: specialtiesInTown(hub, x.city, x.specialty.id).map((s) => ({ label: `${x.place} में ${hiDoctor(s.id, s.name).short}`, href: hiPath(`/specialties/${s.id}/${x.city.id}`) })),
    },
    {
      title: `दूसरे शहरों में ${x.doctor.short}`,
      links: townsForSpecialty(hub, x.specialty.id).filter((c) => c.id !== x.city.id && hasHindi(c.state)).map((c) => ({ label: `${hiPlace(c.name)} में ${x.doctor.short}`, href: hiPath(`/specialties/${x.specialty.id}/${c.id}`) })),
    },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema(crumbs, hiPath(path))) }} />
      <HomeClient
        initialSpecialtyId={x.specialty.id}
        initialCityId={x.city.id}
        pageHeading={hiHeadings.specialtyCity(x.doctor, x.place, x.state)}
        initialDoctors={x.listed}
        breadcrumb={<PageBreadcrumb items={crumbs} />}
        guide={<><HindiGuideSection guide={guide} cms={pageText} /><RelatedLinksSection groups={hubGroups} language={{ label: "Read this page in English", href: path, lang: "en" }} /></>}
        moreDoctors={<MoreDoctorsNearby doctors={unclaimed} heading={x.listed.length > 0 ? "आसपास के और डॉक्टर" : `${x.place} में ${x.doctor.short}`} />}
      />
    </>
  );
}
