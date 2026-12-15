import { NextResponse } from "next/server";
import { getAllDoctors } from "@/lib/api/server";
import { getAllUnclaimedDoctors } from "@/lib/api/unclaimed";
import { uniqueDoctorSlugs } from "@/data/patient";
import { partnerGaps, shareKitPath, unclaimedGaps, type DoctorProfileSummary } from "@/lib/seo/doctorLinks";

// Every listed doctor with what their page still lacks and the clinic name, address, phone and degrees the page shows (no
// personal data beyond what the page shows), for the CMS's
// Marketing → Doctor profiles list. Read by the CMS once a day.

export const revalidate = 3600;

export async function GET() {
  const items: DoctorProfileSummary[] = [];
  try {
    const { doctors } = await getAllDoctors();
    // The address each doctor is served at: two doctors with the same words get told apart, as on their pages.
    const slugs = uniqueDoctorSlugs(doctors);
    for (const d of doctors) {
      const slug = slugs.get(d.id)!;
      items.push({
        id: d.id, slug, name: d.name, kind: "partner", specialty: d.specialty ?? null, city: d.city ?? null, gaps: partnerGaps(d), shareKit: shareKitPath(slug),
        clinic: d.hospitalName ?? d.clinic ?? null, address: d.address ?? null, pincode: d.pincode ?? null, phone: d.hospitalPhone ?? null,
        qualifications: d.qualifications || null,
      });
    }
  } catch {
    /* the partner list is left out; the unclaimed list below still comes */
  }
  try {
    for (const d of await getAllUnclaimedDoctors()) {
      items.push({
        id: d.id, slug: d.slug, name: d.name, kind: "unclaimed", specialty: d.specialty ?? null, city: d.chambers[0]?.clinic.city ?? null,
        gaps: unclaimedGaps(d), shareKit: shareKitPath(d.slug),
        clinic: d.chambers[0]?.clinic.name ?? null, address: d.chambers[0]?.clinic.address ?? null, pincode: null,
        phone: d.chambers[0]?.clinic.receptionPhone ?? null,
        qualifications: d.qualifications || null,
      });
    }
  } catch {
    /* left out */
  }
  return NextResponse.json({ success: true, data: items }, { headers: { "X-Robots-Tag": "noindex" } });
}
