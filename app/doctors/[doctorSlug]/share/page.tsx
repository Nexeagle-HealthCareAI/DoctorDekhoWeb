import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import PatientTopBar from "@/components/patient/PatientTopBar";
import PatientFooter from "@/components/patient/PatientFooter";
import ShareKitClient from "@/components/patient/ShareKitClient";
import { getDoctorById } from "@/lib/api/server";
import { getUnclaimedDoctor } from "@/lib/api/unclaimed";
import { isLegacyDoctorSlug, parseDoctorIdFromSlug } from "@/data/patient";
import { canonicalSlugFor, lookupDoctorSlug } from "@/lib/api/doctorSlugs";
import { badgeHtml, badgeImageUrl, doctorCardUrl, googleListingUrl, profileUrl } from "@/lib/seo/doctorLinks";

// /doctors/{slug}/share: what a doctor (or the clinic) puts up to bring patients to their Doctor Dekho page: the link
// for their Google listing, and a badge for the clinic's website. The CMS sends this page to doctors (Marketing →
// Doctor profiles). Not for search engines.

export const metadata: Metadata = { title: "Share your Doctor Dekho page", robots: { index: false, follow: false } };

async function find(slug: string): Promise<{ name: string; slug: string; partner: boolean } | null> {
  // Partner doctors are served at their clean slug now; lookupDoctorSlug also takes the old "words--id" address.
  const found = await lookupDoctorSlug(slug).catch(() => null);
  if (found?.kind === "doctor") return { name: found.doctor.name, slug: found.canonical, partner: true };
  if (found?.kind === "ambiguous" || !isLegacyDoctorSlug(slug)) return null;
  // An unclaimed doctor's address still ends in "--id".
  const unclaimed = await getUnclaimedDoctor(parseDoctorIdFromSlug(slug));
  if (!unclaimed) return null;
  if (!("id" in unclaimed)) {
    const { doctor: partner } = await getDoctorById(unclaimed.claimedDoctorId);
    return partner ? { name: partner.name, slug: await canonicalSlugFor(partner), partner: true } : null;
  }
  return { name: unclaimed.name, slug: unclaimed.slug, partner: false };
}

export default async function ShareKitPage({ params }: { params: { doctorSlug: string } }) {
  const d = await find(params.doctorSlug);
  if (!d) notFound();
  if (d.slug !== params.doctorSlug) permanentRedirect(`/doctors/${d.slug}/share`);
  return (
    <div className="flex min-h-screen flex-col bg-dd-ground">
      <PatientTopBar showBackButton={true} />
      <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-5 md:py-7">
        <ShareKitClient
          name={d.name}
          profile={profileUrl(d.slug)}
          card={d.partner ? doctorCardUrl(d.slug) : null}
          poster={d.partner ? `/doctors/${d.slug}/poster` : null}
          googleLink={googleListingUrl(d.slug)}
          badge={{ en: { img: badgeImageUrl(d.slug), html: badgeHtml(d.slug, d.name) }, hi: { img: badgeImageUrl(d.slug, "hi"), html: badgeHtml(d.slug, d.name, "hi") } }}
        />
      </main>
      <PatientFooter />
    </div>
  );
}
