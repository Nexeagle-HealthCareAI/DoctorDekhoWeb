import { describe, expect, it } from "vitest";
import { mapArticle, mapLinks, safeLink } from "./mappers";
import { articlesByDoctor, collectWriters, findWriter, writerLinks, writerPath } from "./writers";
import type { HealthArticle } from "./types";

const neha = { id: "3F2A9C1E-5B7D-4E8A-9C21-7D4E5F6A8B90", fullName: "Neha Verma", type: "WRITER", roleTitle: "Product engineer", organisation: "Northfield", bio: "Builds hospital software.", isVerified: true, linkedInUrl: "https://www.linkedin.com/in/neha-verma", orcidId: "0000-0002-1825-0097" };
const arif = { id: "aa11bb22-0000-4000-8000-000000000001", fullName: "Dr. Arif Rahman", type: "HOSPITAL_DOCTOR", speciality: "Urologist", qualification: "MBBS, MS", registrationNumber: "1", registrationCouncil: "BMC", isRegistrationVerified: true, doctorId: "D0C70R00-0000-4000-8000-000000000009" };
const team = { id: "99999999-0000-4000-8000-000000000000", fullName: "NexEagle content team", type: "STAFF" };
const make = (over: Parameters<typeof mapArticle>[0]): HealthArticle => mapArticle({ title: "T", content: "c", updatedAt: "2026-12-01T00:00:00Z", ...over })!;

const articles = [
  make({ id: "off-paper", type: "SECTOR_UPDATE", author: neha, updatedAt: "2026-12-12T00:00:00Z" }),
  make({ id: "kidney-stones", author: team, reviewer: arif, updatedAt: "2026-12-10T00:00:00Z" }),
  make({ id: "blood-in-urine", author: arif, reviewer: arif, updatedAt: "2026-12-05T00:00:00Z" }),
];

describe("writerPath", () => {
  it("is the name and the first eight characters of the id; the team account has no page", () => {
    expect(writerPath(articles[0].author)).toBe("/writers/neha-verma-3f2a9c1e");
    expect(writerPath(articles[2].author)).toBe("/writers/dr-arif-rahman-aa11bb22");
    expect(writerPath(articles[1].author)).toBeNull();
    expect(writerPath(null)).toBeNull();
  });
});

describe("collectWriters and findWriter", () => {
  it("lists what each person wrote and what they only reviewed", () => {
    const ws = collectWriters(articles);
    expect(ws.map((w) => w.person.name).sort()).toEqual(["Dr. Arif Rahman", "Neha Verma"]);
    const a = ws.find((w) => w.person.name === "Dr. Arif Rahman")!;
    expect(a.written.map((x) => x.slug)).toEqual(["blood-in-urine"]);
    expect(a.reviewed.map((x) => x.slug)).toEqual(["kidney-stones"]);
  });

  it("finds the person by the id at the end, whatever name is in front, and gives the real address", () => {
    expect(findWriter(articles, "neha-verma-3f2a9c1e")?.path).toBe("/writers/neha-verma-3f2a9c1e");
    expect(findWriter(articles, "old-name-3f2a9c1e")?.path).toBe("/writers/neha-verma-3f2a9c1e");
    expect(findWriter(articles, "neha-verma-00000000")).toBeNull();
    expect(findWriter(articles, "neha-verma")).toBeNull();
    expect(findWriter(articles, "99999999")).toBeNull();
  });
});

describe("articlesByDoctor", () => {
  it("gives a doctor's written and reviewed articles and their public page, by directory id", () => {
    const r = articlesByDoctor(articles, "d0c70r00-0000-4000-8000-000000000009");
    expect(r.articles.map((a) => a.slug)).toEqual(["kidney-stones", "blood-in-urine"]);
    expect(r.path).toBe("/writers/dr-arif-rahman-aa11bb22");
    expect(articlesByDoctor(articles, "someone-else").articles).toEqual([]);
  });
});

describe("profile links", () => {
  it("shows only https links on the site each one names", () => {
    expect(writerLinks(articles[0].author!)).toEqual([
      { label: "LinkedIn", href: "https://www.linkedin.com/in/neha-verma" },
      { label: "ORCID", href: "https://orcid.org/0000-0002-1825-0097" },
    ]);
    expect(mapLinks({ linkedInUrl: "https://evil.example/linkedin.com", orcidId: "nope", scholarUrl: "http://scholar.google.com/x", websiteUrl: "javascript:alert(1)" }))
      .toEqual({ linkedin: null, orcid: null, scholar: null, website: null });
    expect(safeLink("https://user:pw@example.com")).toBeNull();
    expect(mapLinks({ scholarUrl: "https://scholar.google.co.in/citations?user=a" }).scholar).toBe("https://scholar.google.co.in/citations?user=a");
  });
});
