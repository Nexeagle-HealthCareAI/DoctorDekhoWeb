import type { CityOption, Doctor } from "@/data/patient";
import { getPlaces } from "@/lib/cms/site";
import { areaIsWorthAPage, filterDoctorsByLocation } from "@/lib/filters/doctorLocation";
import { haversineDistance } from "@/lib/distance";
import { townPoint } from "@/lib/location/towns";
import type { RelatedLink } from "@/lib/seo/specialtyListing";

// What the pages people reach from Google ("Urologists in Purnea") say about the doctors they list. Only from the
// doctors' records, and nothing that goes out of date: who sits today is added in the browser (see ListingPage).

const slugify = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
/** "General Physicians" to "general physicians", leaving "ENT" alone. */
export const midSentence = (s: string) => s.split(" ").map((w) => (/^[A-Z]{2,}/.test(w) ? w : w.toLowerCase())).join(" ");

function feeRange(doctors: Doctor[]): { lo: number; hi: number; all: boolean } | null {
  const fees = doctors.map((d) => d.discountedFee ?? d.fee).filter((f): f is number => typeof f === "number" && f > 0);
  return fees.length ? { lo: Math.min(...fees), hi: Math.max(...fees), all: fees.length === doctors.length } : null;
}

/** "3 urologists see patients in Purnea (Purnia). Fees are ₹300 to ₹500, paid at the hospital." */
export function summaryEn(input: { one: string; many: string; where?: string; doctors: Doctor[] }): string {
  const { one, many, where, doctors } = input;
  const at = where ? ` in ${where}` : "";
  if (doctors.length === 0) return `No ${many} are listed${at} yet.`;
  const first = doctors.length === 1 ? `1 ${one} sees patients${at}.` : `${doctors.length} ${many} see patients${at}.`;
  const f = feeRange(doctors);
  if (!f) return first;
  const amount = f.lo === f.hi ? `${rupees(f.lo)}` : `${rupees(f.lo)} to ${rupees(f.hi)}`;
  const fees = f.lo === f.hi ? `The ${f.all ? "" : "listed "}fee is ${amount}` : `${f.all ? "Fees" : "Listed fees"} are ${amount}`;
  return `${first} ${fees}, paid at the hospital.`;
}

export function summaryHi(where: string | undefined, doctors: Doctor[]): string {
  const at = where ? `${where} में` : "डॉक्टर देखो पर";
  if (doctors.length === 0) return `${at} अभी ऐसे किसी डॉक्टर की जानकारी नहीं है।`;
  const first = `${at} ऐसे ${doctors.length} डॉक्टर की जानकारी है।`;
  const f = feeRange(doctors);
  if (!f) return first;
  return `${first} ${f.all ? "फीस" : "बताई गई फीस"} ${f.lo === f.hi ? rupees(f.lo) : `${rupees(f.lo)} से ${rupees(f.hi)}`} है, जो अस्पताल में देनी होती है।`;
}

const NEAREST = 5;

/** For a town with no such doctor yet: the nearest ones, so the page is never a dead end. */
export function nearestDoctors(pool: Doctor[], city: CityOption): Doctor[] {
  const at = townPoint(city);
  if (!at) return pool.filter((d) => d.state === city.state).slice(0, NEAREST);
  const km = (d: Doctor) => {
    const p = d.latitude != null && d.longitude != null ? { lat: d.latitude, lon: d.longitude } : townPoint({ id: "", name: d.city, state: d.state });
    return p ? haversineDistance(at.lat, at.lon, p.lat, p.lon) : Infinity;
  };
  return pool.map((d) => ({ d, km: km(d) })).filter((x) => x.km < 300).sort((a, b) => a.km - b.km).slice(0, NEAREST).map((x) => x.d);
}

/** Links to the parts of a town whose page lists something different from the town's own. */
export async function areaLinks(input: { doctors: Doctor[]; city: CityOption; base: string; label?: (area: string) => string }): Promise<RelatedLink[]> {
  const { areasByCity } = await getPlaces();
  return (areasByCity[input.city.id] ?? [])
    .filter((a) => areaIsWorthAPage(filterDoctorsByLocation(input.doctors, { city: input.city.name, state: input.city.state, area: a }), input.doctors))
    .map((a) => ({ label: input.label?.(a) ?? a, href: `${input.base}/${slugify(a)}` }));
}
