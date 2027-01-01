"use client";

import { useSharedLocation } from "./store";
import { townPoint } from "./towns";

/** Where distances are measured from: the phone's own position, or the centre of the town the patient chose. */
export function usePatientPoint(): { point: { lat: number; lon: number } | null; place: string | null } {
  const { city, coords, source } = useSharedLocation();
  const point = coords && source !== "picked" ? { lat: coords.lat, lon: coords.lng } : townPoint(city);
  return { point, place: city?.name ?? null };
}
