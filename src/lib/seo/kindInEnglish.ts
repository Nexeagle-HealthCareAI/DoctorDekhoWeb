import { problemFor } from "@/components/patient/problems";
import type { Doctor } from "@/data/patient";
import { en } from "@/lib/i18n/dictionaries/en";
import { doctorLabel } from "@/lib/seo/titles";

/** "Bone doctor", the same everyday words the page uses, for what is made on the server (the WhatsApp card, the poster). */
export function kindInEnglish(d: Pick<Doctor, "specialtyId" | "specialty">): string {
  const p = problemFor(d.specialtyId);
  return p ? en[p.doctorKey] : doctorLabel(d.specialtyId, d.specialty);
}
