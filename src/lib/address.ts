/**
 * Joins the parts of an address with commas, leaving out a part that the text before it already ends with, so an address typed
 * as "Line Bazar, Purnea" followed by the town "Purnea" reads "Line Bazar, Purnea", not "Line Bazar, Purnea, Purnea".
 */
export function joinAddress(parts: (string | null | undefined)[]): string {
  const out: string[] = [];
  for (const raw of parts) {
    const part = (raw ?? "").trim().replace(/[,\s]+$/, "");
    if (!part) continue;
    const sofar = out.join(", ").toLowerCase();
    const p = part.toLowerCase();
    if (sofar === p || sofar.endsWith(`, ${p}`)) continue;
    out.push(part);
  }
  return out.join(", ");
}
