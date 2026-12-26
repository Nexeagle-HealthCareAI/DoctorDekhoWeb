import { describe, expect, it } from "vitest";
import { llmsTxt } from "./llms";
import { hiCondition, hiConditionGuide, hinglishNames } from "./hindi";

const BASE = "https://doctordekho.nexeagle.com";

describe("llms.txt", () => {
  it("lists each town's speciality and condition pages from the sitemap, English only", () => {
    const text = llmsTxt({
      siteUrl: BASE,
      urls: ["/", "/specialties/urology/purnea-bihar", "/specialties/urology/purnea-bihar/line-bazar", "/hi/specialties/urology/purnea-bihar",
        "/conditions/kidney-stones/purnea-bihar", "/specialties/pediatrics/kishanganj-bihar", "/doctors/dr-a--1"].map((p) => BASE + p),
      towns: { "purnea-bihar": "Purnia", "kishanganj-bihar": "Kishanganj" },
      specialties: { urology: "Urology", pediatrics: "Pediatrics" },
      articles: [{ title: "Kidney stones", description: "What causes them and when to see a doctor.", path: "/health/conditions/kidney-stones" }],
    });
    expect(text.startsWith("# Doctor Dekho\n\n> ")).toBe(true);
    expect(text).toContain("## Doctors in Purnia");
    expect(text).toContain(`- [Urology doctors in Purnia](${BASE}/specialties/urology/purnea-bihar)`);
    expect(text).toContain(`- [Doctors for kidney stones in Purnia](${BASE}/conditions/kidney-stones/purnea-bihar)`);
    expect(text).not.toContain(`(${BASE}/hi/`);
    expect(text).not.toContain("line-bazar");
    expect(text).toContain("## Health Wiki");
    expect(text.indexOf("## Doctors in Purnia")).toBeLessThan(text.indexOf("## Doctors in Kishanganj"));
    expect(text).not.toMatch(/\bbest\b|\btop\b/i);
  });
});

describe("condition names and guides", () => {
  it("takes Hindi and Hinglish names from the CMS first", () => {
    const names = { vertigo: { hindi: "चक्कर आना", hinglish: ["chakkar"] }, "kidney-stones": { hindi: null, hinglish: ["patthar"] } };
    expect(hiCondition("vertigo")).toBeNull();
    expect(hiCondition("vertigo", names)).toBe("चक्कर आना");
    expect(hiCondition("kidney-stones", names)).toBe("किडनी की पथरी");
    expect(hinglishNames("kidney-stones", names)).toEqual(["patthar", "pathri", "gurde ki pathri", "kidney me pathri"]);
    expect(hinglishNames("unknown")).toEqual([]);
  });

  it("adds the Hinglish names to the Hindi guide", () => {
    expect(hiConditionGuide("पथरी", 2, "पूर्णिया", ["pathri"]).intro).toContain("लोग इसे pathri नाम से भी खोजते हैं।");
  });
});

describe("llms.txt lines from the CMS", () => {
  it("adds the team's facts as plain lines, without headings", async () => {
    const { llmsTxt, noteLines } = await import("./llms");
    expect(noteLines("# Heading\nDoctors are listed free, for life.\n\n- Started in Seemanchal.")).toEqual(["Heading", "Doctors are listed free, for life.", "Started in Seemanchal."]);
    const out = llmsTxt({ siteUrl: "https://doctordekho.nexeagle.com", urls: [], towns: {}, specialties: {}, articles: [], notes: "Doctors are listed free, for life." });
    expect(out).toContain("More about Doctor Dekho:\n- Doctors are listed free, for life.");
    expect(out.match(/^# /gm)).toHaveLength(1);
    expect(llmsTxt({ siteUrl: "https://x", urls: [], towns: {}, specialties: {}, articles: [] })).not.toContain("More about Doctor Dekho");
  });
});
