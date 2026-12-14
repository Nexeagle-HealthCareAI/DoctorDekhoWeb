import { NextResponse } from "next/server";
import { getAllDoctors } from "@/lib/api/server";
import { getAllUnclaimedDoctors } from "@/lib/api/unclaimed";
import { doctorSlug } from "@/data/patient";
import { partnerGaps, shareKitPath, unclaimedGaps, type DoctorProfileSummary } from "@/lib/seo/doctorLinks";

// Every listed doctor with what their page still lacks and the clinic name, address and phone the page shows (no
// personal data beyond what the page shows), for the CMS's
// Marketing → Doctor profiles list. Read by the CMS once a day.

export const revalidate = 3600;

export async function GET() {
  const items: DoctorProfileSummary[] = [];
  try {
    const { doctors } = await getAllDoctors();
    for (const d of doctors) {
      const slug = doctorSlug(d, d.city);
      items.push({
        slug, name: d.name, kind: "partner", specialty: d.specialty ?? null, city: d.city ?? null, gaps: partnerGaps(d), shareKit: shareKitPath(slug),
        clinic: d.hospitalName ?? d.clinic ?? null, address: d.address ?? null, pincode: d.pincode ?? null, phone: d.hospitalPhone ?? null,
      });
    }
  } catch {
    /* the partner list is left out; the unclaimed list below still comes */
  }
  try {
    for (const d of await getAllUnclaimedDoctors()) {
      items.push({
        slug: d.slug, name: d.name, kind: "unclaimed", specialty: d.specialty ?? null, city: d.chambers[0]?.clinic.city ?? null,
        gaps: unclaimedGaps(d), shareKit: shareKitPath(d.slug),
        clinic: d.chambers[0]?.clinic.name ?? null, address: d.chambers[0]?.clinic.address ?? null, pincode: null,
        phone: d.chambers[0]?.clinic.receptionPhone ?? null,
      });
    }
  } catch {
    /* left out */
  }
  return NextResponse.json({ success: true, data: items }, { headers: { "X-Robots-Tag": "noindex" } });
}
