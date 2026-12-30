import { describe, expect, it, vi } from "vitest";
import { addReference, fromCrossref, fromPubmed, lookupCitation, parseSource } from "./cite";

describe("parseSource", () => {
  it("tells a DOI, a PubMed number, a web address and plain words apart", () => {
    expect(parseSource("10.1056/NEJMoa2034577")).toEqual({ kind: "doi", id: "10.1056/NEJMoa2034577" });
    expect(parseSource("https://doi.org/10.1016/S0140-6736(20)30183-5.")).toEqual({ kind: "doi", id: "10.1016/S0140-6736(20)30183-5" });
    expect(parseSource("PMID: 33301246")).toEqual({ kind: "pmid", id: "33301246" });
    expect(parseSource("https://pubmed.ncbi.nlm.nih.gov/33301246/")).toEqual({ kind: "pmid", id: "33301246" });
    expect(parseSource("abdm.gov.in/publications")).toEqual({ kind: "url", id: "https://abdm.gov.in/publications" });
    expect(parseSource("National Health Policy, 2017")).toEqual({ kind: "text", id: "National Health Policy, 2017" });
    expect(parseSource("  ")).toBeNull();
  });
});

const crossref = { message: { title: ["Safety and Efficacy of the <i>BNT162b2</i> Vaccine"], author: [{ family: "Polack", given: "Fernando P." }, { family: "Thomas", given: "Stephen J." }, { family: "Kitchin", given: "Nicholas" }, { family: "Absalon", given: "Judith" }], "container-title": ["New England Journal of Medicine"], issued: { "date-parts": [[2020, 12, 31]] } } };
const pubmed = { result: { "33301246": { title: "Safety and Efficacy of the BNT162b2 mRNA Covid-19 Vaccine.", authors: [{ name: "Polack FP" }, { name: "Thomas SJ" }], fulljournalname: "The New England journal of medicine", pubdate: "2020 Dec 31" } } };

describe("reference lines", () => {
  it("writes who, title, journal, year and the address from Crossref", () => {
    expect(fromCrossref(crossref, "10.1056/NEJMoa2034577")).toBe("Polack FP, Thomas SJ, Kitchin N, et al. Safety and Efficacy of the BNT162b2 Vaccine. New England Journal of Medicine. 2020. https://doi.org/10.1056/NEJMoa2034577");
    expect(fromCrossref({ message: {} }, "10.1/x")).toBeNull();
  });
  it("writes the same from PubMed", () => {
    expect(fromPubmed(pubmed, "33301246")).toBe("Polack FP, Thomas SJ. Safety and Efficacy of the BNT162b2 mRNA Covid-19 Vaccine. The New England journal of medicine. 2020. https://pubmed.ncbi.nlm.nih.gov/33301246/");
  });
});

describe("lookupCitation", () => {
  const ok = (body: unknown) => vi.fn(async (_url: string) => new Response(JSON.stringify(body), { status: 200 }));
  it("asks Crossref for a DOI and PubMed for a PubMed number", async () => {
    const f = ok(crossref);
    expect(await lookupCitation("10.1056/NEJMoa2034577", f)).toMatchObject({ found: true });
    expect(String(f.mock.calls[0][0])).toBe("https://api.crossref.org/works/10.1056%2FNEJMoa2034577");
    const g = ok(pubmed);
    expect((await lookupCitation("33301246", g))?.line).toContain("https://pubmed.ncbi.nlm.nih.gov/33301246/");
    expect(String(g.mock.calls[0][0])).toContain("eutils.ncbi.nlm.nih.gov");
  });
  it("gives the address itself when the lookup fails, and never throws", async () => {
    expect(await lookupCitation("10.1056/NEJMoa2034577", vi.fn(async () => { throw new Error("offline"); }))).toEqual({ line: "https://doi.org/10.1056/NEJMoa2034577", found: false });
    expect(await lookupCitation("10.1000/none", vi.fn(async () => new Response("", { status: 404 })))).toEqual({ line: "https://doi.org/10.1000/none", found: false });
  });
  it("does not go to the network for a web address or plain words", async () => {
    const f = vi.fn();
    expect(await lookupCitation("https://abdm.gov.in/publications", f)).toEqual({ line: "https://abdm.gov.in/publications", found: false });
    expect(await lookupCitation("National Health Policy, 2017", f)).toEqual({ line: "National Health Policy, 2017", found: false });
    expect(f).not.toHaveBeenCalled();
  });
});

describe("addReference", () => {
  it("numbers a new line after the ones already there, and does not list the same line twice", () => {
    expect(addReference("", "First.")).toEqual({ references: "First.", number: 1 });
    expect(addReference("First.\n\nSecond.", "Third.")).toEqual({ references: "First.\nSecond.\nThird.", number: 3 });
    expect(addReference("First.\nSecond.", "second.")).toEqual({ references: "First.\nSecond.", number: 2 });
  });
});
