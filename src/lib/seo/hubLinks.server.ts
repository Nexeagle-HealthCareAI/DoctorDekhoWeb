import { getAllDoctors } from "@/lib/api/server";
import { getAllUnclaimedDoctors } from "@/lib/api/unclaimed";
import { getPlaces } from "@/lib/cms/site";
import type { HubData } from "./hubLinks";

/** What the hub links need: partner doctors, the towns (curated and from the CMS) and unclaimed doctors. Each read is cached. */
export async function getHubData(): Promise<HubData> {
  const [{ doctors }, { cities }, unclaimed] = await Promise.all([
    getAllDoctors(),
    getPlaces(),
    getAllUnclaimedDoctors().catch(() => []),
  ]);
  return { doctors, cities, unclaimed };
}
