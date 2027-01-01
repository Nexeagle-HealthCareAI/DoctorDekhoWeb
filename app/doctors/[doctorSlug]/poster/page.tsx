import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import ClinicPoster from "@/components/patient/ClinicPoster";
import { lookupDoctorSlug } from "@/lib/api/doctorSlugs";
import { posterLinkUrl } from "@/lib/seo/doctorLinks";
import { kindInEnglish } from "@/lib/seo/kindInEnglish";

// /doctors/{slug}/poster: an A4 poster for the clinic wall, with a QR code to the doctor's page. Not for search engines.

export const metadata: Metadata = { title: "Clinic poster", robots: { index: false, follow: false } };

export default async function PosterPage({ params }: { params: { doctorSlug: string } }) {
  const found = await lookupDoctorSlug(params.doctorSlug);
  if (found?.kind !== "doctor") notFound();
  if (params.doctorSlug !== found.canonical) redirect(`/doctors/${found.canonical}/poster`);
  const d = found.doctor;
  return (
    <ClinicPoster name={d.name} photo={d.photo} initials={d.initials} kind={kindInEnglish(d)} qualifications={d.qualifications}
      hospital={[d.hospitalName, d.city].filter(Boolean).join(", ")} link={posterLinkUrl(found.canonical)} back={`/doctors/${found.canonical}/share`} />
  );
}
