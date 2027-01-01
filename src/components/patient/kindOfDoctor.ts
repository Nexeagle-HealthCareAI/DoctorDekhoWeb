"use client";

import { useCallback } from "react";
import type { Doctor } from "@/data/patient";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { translateSpecialty } from "@/lib/i18n/specialties";
import { problemFor } from "./problems";

/** What to call this doctor in everyday words ("Bone doctor"), or the specialty's own name where there is no plain one. */
export function useKindOfDoctor() {
  const { t, locale } = useTranslation();
  return useCallback(
    (d: Pick<Doctor, "specialtyId" | "specialty">) => {
      const p = problemFor(d.specialtyId);
      return p ? t(p.doctorKey) : translateSpecialty(d.specialtyId, d.specialty, locale);
    },
    [t, locale]
  );
}
