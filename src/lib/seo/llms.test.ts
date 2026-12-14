import { describe, expect, it } from "vitest";
import { llmsTxt } from "./llms";
import { conditionGuide } from "./conditionGuide";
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

  it("writes a short English guide with visible questions, the Hinglish names and the emergency line", () => {
    const g = conditionGuide("Kidney Stones", "Purnia", 3, ["pathri"]);
    expect(g.intro[0]).toContain("3 doctors on Doctor Dekho");
    expect(g.intro).toContain("People also search for it as pathri.");
    expect(g.intro.join(" ")).toContain("call 108");
    expect(g.faqs[0].q).toBe("Who treats kidney stones in Purnia?");
    expect(conditionGuide("Vertigo", "Araria", 0).intro[0]).toContain("no doctor listed");
    expect(JSON.stringify(g)).not.toMatch(/\bbest\b|\btop\b/i);
    expect(hiConditionGuide("पथरी", 2, "पूर्णिया", ["pathri"]).intro).toContain("लोग इसे pathri नाम से भी खोजते हैं।");
  });
});
