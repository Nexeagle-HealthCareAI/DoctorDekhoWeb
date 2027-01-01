import { CITIES, cityId, type CityOption } from "@/data/patient";

// The towns and blocks a patient can choose when the phone does not give its position. Centre points, so a distance
// worked out from one is "about".
const POINTS: { name: string; lat: number; lon: number }[] = [
  { name: "Purnea", lat: 25.777, lon: 87.475 },
  { name: "Kasba", lat: 25.85, lon: 87.53 },
  { name: "Araria", lat: 26.15, lon: 87.52 },
  { name: "Kishanganj", lat: 26.1, lon: 87.95 },
  { name: "Katihar", lat: 25.54, lon: 87.57 },
  { name: "Baisi", lat: 25.86, lon: 87.75 },
];

export const TOWNS: (CityOption & { lat: number; lon: number })[] = POINTS.map((p) => {
  const known = CITIES.find((c) => c.name === p.name && c.state === "Bihar");
  return { ...(known ?? { id: cityId(p.name, "Bihar"), name: p.name, state: "Bihar" }), lat: p.lat, lon: p.lon };
});

/** The centre of a town in the list; null for any other place. */
export function townPoint(city: CityOption | null | undefined): { lat: number; lon: number } | null {
  const t = city ? TOWNS.find((x) => x.id === city.id || (x.name === city.name && (!city.state || x.state === city.state))) : undefined;
  return t ? { lat: t.lat, lon: t.lon } : null;
}
