import type { CityOption, Doctor } from "@/data/patient";
import { specialties } from "@/data/patient";
import { filterDoctorsByLocation } from "@/lib/filters/doctorLocation";
import { specialtyIdForCategory } from "@/lib/api/mappers";
import type { UnclaimedDoctor } from "@/lib/api/unclaimedShared";

// Links between a speciality's page and its pages in each town, and between the specialities of one town. Only pages
// that have a doctor on them are linked: the same rule the sitemap uses, so no link goes to an empty (noindex) page.
// Without these, the town pages were reached only from a doctor's own page, and Google found many of them only
// through the sitemap.

export interface HubData {
  doctors: Doctor[];
  cities: CityOption[];
  unclaimed: Pick<UnclaimedDoctor, "specialtyCategory" | "chambers">[];
}

function unclaimedIn(data: HubData, specialtyId: string, city: CityOption): boolean {
  return data.unclaimed.some((d) =>
    specialtyIdForCategory(d.specialtyCategory) === specialtyId &&
    d.chambers.some((ch) => ch.clinic.city.trim().toLowerCase() === city.name.trim().toLowerCase()));
}

/** Whether the speciality has a doctor in the town, partner or unclaimed. */
export function hasDoctors(data: HubData, specialtyId: string, city: CityOption): boolean {
  return filterDoctorsByLocation(data.doctors, { specialtyId, city: city.name, state: city.state }).length > 0 || unclaimedIn(data, specialtyId, city);
}

/** The towns where a speciality has a doctor, in the order of the town list. */
export function townsForSpecialty(data: HubData, specialtyId: string): CityOption[] {
  return data.cities.filter((c) => hasDoctors(data, specialtyId, c));
}

/** The other specialities that have a doctor in this town, in the order of the speciality list. */
export function specialtiesInTown(data: HubData, city: CityOption, except?: string): { id: string; name: string }[] {
  return specialties.filter((s) => s.id !== except && hasDoctors(data, s.id, city)).map((s) => ({ id: s.id, name: s.name }));
}
