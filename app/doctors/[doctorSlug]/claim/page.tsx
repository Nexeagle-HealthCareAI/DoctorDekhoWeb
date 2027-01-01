import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import PatientTopBar from "@/components/patient/PatientTopBar";
import PatientFooter from "@/components/patient/PatientFooter";
import ClaimClient from "@/components/patient/unclaimed/ClaimClient";
import { getUnclaimedDoctor } from "@/lib/api/unclaimed";
import { parseDoctorIdFromSlug } from "@/data/patient";

// /doctors/{slug}/claim: the doctor (or clinic staff) claims an unclaimed profile. Not for search engines. A profile that is
// already claimed, or has joined 1HMS, goes back to its page.

export const metadata: Metadata = { title: "Claim this profile", robots: { index: false, follow: false } };

export default async function ClaimPage({ params }: { params: { doctorSlug: string } }) {
  const found = await getUnclaimedDoctor(parseDoctorIdFromSlug(params.doctorSlug));
  if (!found) notFound();
  if (!("id" in found) || found.ownerVerified) redirect(`/doctors/${params.doctorSlug}`);
  return (
    <div className="min-h-screen bg-dd-ground pb-24">
      <PatientTopBar showBackButton={true} />
      <main className="mx-auto max-w-xl px-4 py-5">
        <ClaimClient doctorId={found.id} doctorName={found.name} clinicName={found.chambers[0]?.clinic.name} profileHref={`/doctors/${found.slug}`} />
      </main>
      <PatientFooter />
    </div>
  );
}
