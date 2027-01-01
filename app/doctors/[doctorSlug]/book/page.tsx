import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import DoctorDetailClient from "@/components/patient/DoctorDetailClient";
import { getLiveReviews, getSimilarDoctors } from "@/lib/api/doctorPage";
import { lookupDoctorSlug } from "@/lib/api/doctorSlugs";

// /doctors/{slug}/book: the quick profile a patient sees while choosing among doctors, with the times and the map first.
// Not for search engines: Google, WhatsApp, posters and the badge all open the doctor's own page, /doctors/{slug}.

interface PageProps { params: { doctorSlug: string } }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const found = await lookupDoctorSlug(params.doctorSlug);
  const name = found?.kind === "doctor" ? found.doctor.name : "a doctor";
  return { title: { absolute: `Book ${name} | Doctor Dekho` }, robots: { index: false, follow: true } };
}

export default async function QuickProfilePage({ params }: PageProps) {
  const found = await lookupDoctorSlug(params.doctorSlug);
  if (!found) notFound();
  // Two doctors share the address: the main page asks which one.
  if (found.kind === "ambiguous") redirect(`/doctors/${params.doctorSlug}`);
  if (params.doctorSlug !== found.canonical) redirect(`/doctors/${found.canonical}/book`);
  const [similarDoctors, reviews] = await Promise.all([getSimilarDoctors(found.doctor), getLiveReviews(found.doctor.id)]);
  return <DoctorDetailClient doctor={found.doctor} similarDoctors={similarDoctors} canonicalSlug={found.canonical} initialReviews={reviews?.initial} />;
}
