import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import PatientTopBar from "@/components/patient/PatientTopBar";
import PatientFooter from "@/components/patient/PatientFooter";
import ShareKitClient from "@/components/patient/ShareKitClient";
import { getDoctorById } from "@/lib/api/server";
import { getUnclaimedDoctor } from "@/lib/api/unclaimed";
import { doctorSlug, parseDoctorIdFromSlug } from "@/data/patient";
import { badgeHtml, badgeImageUrl, googleListingUrl, profileUrl } from "@/lib/seo/doctorLinks";

// /doctors/{slug}/share: what a doctor (or the clinic) puts up to bring patients to their Doctor Dekho page: the link
// for their Google listing, and a badge for the clinic's website. The CMS sends this page to doctors (Marketing →
// Doctor profiles). Not for search engines.

export const metadata: Metadata = { title: "Share your Doctor Dekho page", robots: { index: false, follow: false } };

async function find(slug: string): Promise<{ name: string; slug: string } | null> {
  const id = parseDoctorIdFromSlug(slug);
  const { doctor } = await getDoctorById(id).catch(() => ({ doctor: null }));
  if (doctor) return { name: doctor.name, slug: doctorSlug(doctor, doctor.city) };
  const found = await getUnclaimedDoctor(id);
  if (!found) return null;
  if (!("id" in found)) {
    const { doctor: partner } = await getDoctorById(found.claimedDoctorId);
    return partner ? { name: partner.name, slug: doctorSlug(partner, partner.city) } : null;
  }
  return { name: found.name, slug: found.slug };
}

export default async function ShareKitPage({ params }: { params: { doctorSlug: string } }) {
  const d = await find(params.doctorSlug);
  if (!d) notFound();
  if (d.slug !== params.doctorSlug) permanentRedirect(`/doctors/${d.slug}/share`);
  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <PatientTopBar showBackButton={true} />
      <main className="mx-auto max-w-2xl px-4 py-5">
        <ShareKitClient
          name={d.name}
          profile={profileUrl(d.slug)}
          googleLink={googleListingUrl(d.slug)}
          badge={{ en: { img: badgeImageUrl(d.slug), html: badgeHtml(d.slug, d.name) }, hi: { img: badgeImageUrl(d.slug, "hi"), html: badgeHtml(d.slug, d.name, "hi") } }}
        />
      </main>
      <PatientFooter />
    </div>
  );
}
