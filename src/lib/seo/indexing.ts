import type { Metadata } from "next";
import type { Doctor } from "@/data/patient";
import { areaIsWorthAPage } from "@/lib/filters/doctorLocation";

/**
 * A directory page with no doctor on it ("No doctors match your criteria") gives a searcher nothing, and
 * search engines treat a pile of such pages as thin content. Keep it out of the index, but let the links on
 * it be followed. The page itself still opens normally, and starts being indexed again as soon as a doctor
 * is onboarded there (the page is rebuilt hourly).
 */
export function robotsWhenEmpty(doctorCount: number): Pick<Metadata, "robots"> {
  return doctorCount === 0 ? { robots: { index: false, follow: true } } : {};
}

/** The same for a part of a town, which must also list something different from the town's own page (see areaIsWorthAPage). */
export function robotsForArea(inThisArea: Doctor[], inTheTown: Doctor[]): Pick<Metadata, "robots"> {
  return areaIsWorthAPage(inThisArea, inTheTown) ? {} : robotsWhenEmpty(0);
}
