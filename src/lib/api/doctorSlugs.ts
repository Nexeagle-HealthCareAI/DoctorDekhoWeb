import { doctorSlug, isLegacyDoctorSlug, parseDoctorIdFromSlug, uniqueDoctorSlugs, type Doctor } from "@/data/patient";
import { getAllDoctors, getDoctorById } from "@/lib/api/server";

// Finds the doctor behind a /doctors/{slug} address. Two kinds of address reach here:
//  - the clean slug ("dr-x-urology-purnea"), looked up in the whole directory (getAllDoctors is cached), and
//  - the old "words--id" address, looked up by id exactly as before, then sent on to the clean slug.
// Server-only: it needs the whole directory, which a paginated client list does not have.

export type DoctorSlugLookup =
  | { kind: "doctor"; doctor: Doctor; canonical: string }
  | { kind: "ambiguous"; doctors: { doctor: Doctor; slug: string }[] };

/** The slug this doctor is served at (and should be linked, canonicalised and listed in the sitemap under). */
export async function canonicalSlugFor(doctor: Doctor): Promise<string> {
  try {
    const { doctors } = await getAllDoctors();
    const slug = uniqueDoctorSlugs(doctors).get(doctor.id);
    if (slug) return slug;
  } catch {
    // The directory could not be read: the plain slug is right unless two doctors clash, which this page cannot tell.
  }
  return doctorSlug(doctor, doctor.city);
}

export async function lookupDoctorSlug(rawSlug: string): Promise<DoctorSlugLookup | null> {
  const slug = rawSlug.toLowerCase();

  if (isLegacyDoctorSlug(slug)) {
    const { doctor } = await getDoctorById(parseDoctorIdFromSlug(rawSlug));
    return doctor ? { kind: "doctor", doctor, canonical: await canonicalSlugFor(doctor) } : null;
  }

  const { doctors } = await getAllDoctors();
  const slugs = uniqueDoctorSlugs(doctors);
  const exact = doctors.find((d) => slugs.get(d.id) === slug);
  if (exact) return { kind: "doctor", doctor: exact, canonical: slug };

  // The plain slug of doctors who share it: list them rather than guess one.
  const sameWords = doctors.filter((d) => doctorSlug(d, d.city) === slug);
  if (sameWords.length > 1) return { kind: "ambiguous", doctors: sameWords.map((doctor) => ({ doctor, slug: slugs.get(doctor.id)! })) };
  if (sameWords.length === 1) return { kind: "doctor", doctor: sameWords[0], canonical: slugs.get(sameWords[0].id)! };

  // An address from before the doctor's speciality (or the way it is worded) was corrected: the name and the town
  // are still the doctor's, only the words between them differ. Move it to the current address, so links and
  // search rankings carry over instead of ending in "not found". Only when exactly one doctor fits.
  const moved = doctors.filter((d) => {
    const words = doctorSlug({ name: d.name, specialty: "" }, d.city);
    const name = doctorSlug({ name: d.name, specialty: "" });
    const town = words.slice(name.length).replace(/^-/, "");
    return name !== "" && slug.startsWith(`${name}-`) && town !== "" && slug.endsWith(`-${town}`);
  });
  // "Dr Anil" and "Dr Anil Kapoor" both start "dr-anil-": the doctor with the longer name is the better fit.
  const longest = Math.max(0, ...moved.map((d) => doctorSlug({ name: d.name, specialty: "" }).length));
  const best = moved.filter((d) => doctorSlug({ name: d.name, specialty: "" }).length === longest);
  if (best.length === 1) return { kind: "doctor", doctor: best[0], canonical: slugs.get(best[0].id)! };
  return null;
}
