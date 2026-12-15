import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { specialties } from "@/data/patient";
import HomeClient from "@/app/home-client";
import { getAllDoctors } from "@/lib/api/server";
import { filterDoctorsByLocation } from "@/lib/filters/doctorLocation";
import { robotsWhenEmpty } from "@/lib/seo/indexing";
import PageBreadcrumb from "@/components/patient/PageBreadcrumb";
import HindiGuideSection from "@/components/patient/HindiGuideSection";
import { getPageText, withPageText } from "@/lib/cms/site";
import { breadcrumbSchema, jsonLd } from "@/lib/seo/breadcrumbs";
import { HI_HOME, hasHindi, hiDescriptions, hiDoctor, hiHeadings, hiPath, hiPlace, hiSpecialtyGuide, hiTitles, languageAlternates } from "@/lib/seo/hindi";
import RelatedLinksSection from "@/components/patient/RelatedLinksSection";
import { townsForSpecialty } from "@/lib/seo/hubLinks";
import { getHubData } from "@/lib/seo/hubLinks.server";

// Hindi version of /specialties/{specialty}.

export const revalidate = 3600;

interface PageProps { params: { specialty: string } }

export async function generateStaticParams() {
  return specialties.map((s) => ({ specialty: s.id }));
}

async function load(params: PageProps["params"]) {
  const specialty = specialties.find((s) => s.id === params.specialty);
  if (!specialty) return null;
  const { doctors } = await getAllDoctors();
  return { specialty, listed: filterDoctorsByLocation(doctors, { specialtyId: specialty.id }), doctor: hiDoctor(specialty.id, specialty.name) };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const x = await load(params);
  if (!x) return { title: "Not Found" };
  const path = `/specialties/${params.specialty}`;
  const title = hiTitles.specialty(x.doctor);
  const description = hiDescriptions.specialty(x.doctor);
  const meta: Metadata = {
    title,
    description,
    alternates: languageAlternates(path, "hi", true),
    openGraph: { title, description, url: hiPath(path), locale: "hi_IN" },
    ...robotsWhenEmpty(x.listed.length),
  };
  return withPageText(meta, await getPageText(hiPath(path)));
}

export default async function HindiSpecialtyPage({ params }: PageProps) {
  const x = await load(params);
  if (!x) notFound();
  const path = `/specialties/${params.specialty}`;
  const pageText = await getPageText(hiPath(path));
  const crumbs = [{ label: HI_HOME, href: "/hi" }, { label: x.doctor.short }];
  const towns = townsForSpecialty(await getHubData(), x.specialty.id).filter((c) => hasHindi(c.state));
  const townGroups = [{ title: `शहर के अनुसार ${x.doctor.short}`, links: towns.map((c) => ({ label: `${hiPlace(c.name)} में ${x.doctor.short}`, href: hiPath(`/specialties/${x.specialty.id}/${c.id}`) })) }];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema(crumbs, hiPath(path))) }} />
      <HomeClient
        initialSpecialtyId={x.specialty.id}
        pageHeading={hiHeadings.specialty(x.doctor)}
        initialDoctors={x.listed}
        breadcrumb={<PageBreadcrumb items={crumbs} />}
        guide={<><HindiGuideSection guide={hiSpecialtyGuide(x.doctor, x.listed.length)} cms={pageText} /><RelatedLinksSection groups={townGroups} language={{ label: "Read this page in English", href: path, lang: "en" }} /></>}
      />
    </>
  );
}
