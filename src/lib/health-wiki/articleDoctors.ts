import { cityId, specialties, type CityOption, type Doctor } from "@/data/patient";
import { filterDoctorsByLocation } from "@/lib/filters/doctorLocation";
import { doctorsLinkForCondition, specialtyIdForCondition } from "./conditionSpecialty";
import type { HealthArticle } from "./types";

// Who a reader can see after a medical guide: the doctor who wrote or checked it, when they can be booked here. Nobody else is put
// beside them. Otherwise the doctors in town who treat what the guide is about.

const AT_MOST = 3;

export interface ArticleDoctors {
  heading: string;
  doctors: Doctor[];
  /** A page that really lists more doctors for this, or the home page. */
  more: string;
}

export function doctorsForArticle(article: HealthArticle, all: Doctor[], city: Pick<CityOption, "name" | "state">): ArticleDoctors | null {
  if (article.type !== "MEDICAL") return null;
  const specialtyIds = specialties.map((s) => s.id);
  const more = doctorsLinkForCondition({ slug: article.relatedConditionSlug, doctors: all, city: { id: cityId(city.name, city.state), ...city }, specialtyIds }) ?? "/";
  const find = (id: string | null | undefined) => (id ? all.find((d) => d.id.toLowerCase() === id.toLowerCase()) : undefined);

  const writers = [article.author, ...(article.coAuthors ?? [])].map((p) => find(p?.doctorId)).filter((d): d is Doctor => !!d);
  if (writers.length > 0) return { heading: writers.length > 1 ? "See the doctors who wrote this" : "See the doctor who wrote this", doctors: writers.slice(0, AT_MOST), more };
  const checker = find(article.reviewer?.doctorId);
  if (checker) return { heading: "See the doctor who checked this", doctors: [checker], more };

  const specialtyId = specialtyIdForCondition(article.relatedConditionSlug, specialtyIds);
  const near = specialtyId ? filterDoctorsByLocation(all, { specialtyId, city: city.name, state: city.state }).slice(0, AT_MOST) : [];
  return { heading: "See a doctor about this", doctors: near, more };
}
