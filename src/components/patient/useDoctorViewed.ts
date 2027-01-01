"use client";

import { useEffect } from "react";
import { trackEvent, recordLead } from "@/lib/analytics";
import type { Doctor } from "@/data/patient";

let last = "";

/**
 * Counts a look at a doctor ("Search-to-View Rate" and "Specialty Demand" in the CMS, and a profile-view lead for the
 * hospital). Going from the quick profile to the doctor's own page is still one look, so it is counted once.
 */
export function useDoctorViewed(doctor: Pick<Doctor, "id" | "specialtyId" | "hospitalId">) {
  const { id, specialtyId, hospitalId } = doctor;
  useEffect(() => {
    if (last === id) return;
    last = id;
    trackEvent("doctor_profile_viewed", { doctorId: id, specialtyId });
    if (hospitalId) recordLead({ hospitalId, doctorId: id, leadType: "DoctorProfileView" });
  }, [id, specialtyId, hospitalId]);
}
