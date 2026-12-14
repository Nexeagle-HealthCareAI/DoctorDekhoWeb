import { describe, expect, it } from "vitest";
import {
  enPath, faqSchema, hasHindi, hiCondition, hiConditionGuide, hiDescriptions, hiDoctor, hiDoctorFull, hiPath, hiPlace, hiSpecialtyGuide,
  hiTitles, languageAlternates,
} from "./hindi";
import { TITLE_BRAND, TITLE_MAX, DESCRIPTION_MAX } from "./titles";

describe("Hindi pages", () => {
  it("exist only for towns in Hindi-speaking states", () => {
    expect(hasHindi("Bihar")).toBe(true);
    expect(hasHindi(" delhi ")).toBe(true);
    expect(hasHindi("West Bengal")).toBe(false);
    expect(hasHindi("Tamil Nadu")).toBe(false);
    expect(hasHindi(null)).toBe(false);
  });

  it("live under /hi and point to each other with hreflang", () => {
    expect(hiPath("/")).toBe("/hi");
    expect(hiPath("/specialties/urology/purnea-bihar")).toBe("/hi/specialties/urology/purnea-bihar");
    expect(enPath("/hi/specialties/urology")).toBe("/specialties/urology");
    expect(enPath("/hi")).toBe("/");
    expect(languageAlternates("/specialties/urology", "hi", true)).toEqual({
      canonical: "/hi/specialties/urology",
      languages: { "en-IN": "/specialties/urology", "hi-IN": "/hi/specialties/urology", "x-default": "/specialties/urology" },
    });
    expect(languageAlternates("/specialties/urology/chennai-tamil-nadu", "en", false)).toEqual({ canonical: "/specialties/urology/chennai-tamil-nadu" });
  });

  it("name doctors and places the way people search in Hindi, and leave unknown names alone", () => {
    const uro = hiDoctor("urology", "Urology");
    expect(hiDoctorFull(uro)).toBe("यूरोलॉजिस्ट (मूत्र रोग विशेषज्ञ)");
    expect(hiDoctorFull(hiDoctor("physiotherapy", "Physiotherapy"))).toBe("फिजियोथेरेपिस्ट");
    expect(hiDoctor("unknown", "Sleep Medicine").short).toBe("Sleep Medicine");
    expect(hiPlace("Purnea")).toBe("पूर्णिया");
    expect(hiPlace("Line Bazar")).toBe("लाइन बाज़ार");
    expect(hiPlace("Rampur Khas")).toBe("Rampur Khas");
    expect(hiCondition("kidney-stones")).toBe("किडनी की पथरी");
    expect(hiCondition("some-rare-thing")).toBeNull();
  });

  it("fit titles and descriptions into search results, with no claims of being the best", () => {
    const uro = hiDoctor("urology", "Urology");
    for (const t of [hiTitles.specialty(uro), hiTitles.specialtyCity(uro, "पूर्णिया"), hiTitles.specialtyArea(uro, "लाइन बाज़ार", "पूर्णिया"),
      hiTitles.conditionCity("किडनी की पथरी", "पूर्णिया")]) {
      expect(t.length + TITLE_BRAND.length).toBeLessThanOrEqual(TITLE_MAX + 5);
      expect(t).not.toMatch(/सबसे अच्छे|बेस्ट|टॉप/);
    }
    expect(hiTitles.specialtyCity(uro, "पूर्णिया")).toContain("पूर्णिया में यूरोलॉजिस्ट");
    expect(hiDescriptions.specialty(uro, "पूर्णिया, बिहार").length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(hiDescriptions.condition("किडनी की पथरी", "पूर्णिया, बिहार").length).toBeLessThanOrEqual(DESCRIPTION_MAX);
  });

  it("give each page its own text and questions, with an emergency line and no promises", () => {
    const g = hiSpecialtyGuide(hiDoctor("urology", "Urology"), 3, "पूर्णिया");
    expect(g.intro[0]).toContain("3 डॉक्टरों की जानकारी है");
    expect(g.intro.join(" ")).toContain("108");
    expect(g.faqs.map((f) => f.q)).toContain("मूत्र रोग विशेषज्ञ किन समस्याओं का इलाज करते हैं?");
    expect(JSON.stringify(g)).not.toMatch(/गारंटी|पक्का इलाज|100%/);
    expect(hiSpecialtyGuide(hiDoctor("urology", "Urology"), 0, "पूर्णिया").intro[0]).toContain("अभी किसी डॉक्टर की जानकारी नहीं है");
    const c = hiConditionGuide("किडनी की पथरी", 1, "पूर्णिया");
    expect(c.intro[0]).toContain("एक डॉक्टर की जानकारी है");
    const schema = faqSchema(c.faqs);
    expect(schema["@type"]).toBe("FAQPage");
    expect(schema.inLanguage).toBe("hi-IN");
    expect(schema.mainEntity).toHaveLength(c.faqs.length);
  });
});
