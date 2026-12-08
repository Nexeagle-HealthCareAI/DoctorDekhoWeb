import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Doctor } from "@/data/patient";
import ConditionFaqSection from "@/components/patient/ConditionFaqSection";
import { doctorFaqSchema } from "@/lib/seo/doctorFaq";
import { buildConditionCityFaq, buildSpecialtyAreaFaq } from "./conditionCityFaq";

const d = (o: Partial<Doctor>) => ({ name: "Dr A", specialty: "Urologist", languages: [], ...o }) as unknown as Doctor;
const input = (doctors: Doctor[]) => ({ condition: "Kidney Stones", where: "Purnea, Bihar", doctors });

describe("buildConditionCityFaq", () => {
  it("has no questions when no doctor is listed", () => {
    expect(buildConditionCityFaq(input([]))).toEqual([]);
  });
  it("answers from the listed doctors only", () => {
    const faqs = buildConditionCityFaq(input([
      d({ name: "Dr A", hospitalName: "Glisan", fee: 500, languages: ["Hindi"] }),
      d({ name: "Dr B", hospitalName: "RK", fee: 800, languages: ["Hindi", "Urdu"] }),
    ]));
    const all = faqs.map((f) => f.a).join(" ");
    expect(all).toContain("2 doctors");
    expect(all).toContain("Dr A (Urologist, Glisan)");
    expect(all).toContain("Glisan, RK");
    expect(all).toContain("₹500 to ₹800");
    expect(all).toContain("Hindi, Urdu");
  });
  it("leaves out fee, hospital and language questions the data cannot answer", () => {
    const qs = buildConditionCityFaq(input([d({})])).map((f) => f.q).join("|");
    expect(qs).not.toMatch(/fee|Where can I consult|languages/);
    expect(qs).toMatch(/Which doctors treat/);
    expect(qs).toMatch(/How do I book/);
  });
  it("says a single fee once and singular doctor", () => {
    const faqs = buildConditionCityFaq(input([d({ fee: 600 })]));
    expect(faqs[0].a).toContain("1 doctor ");
    expect(faqs.find((f) => /fee/.test(f.q))?.a).toBe("The listed consultation fee is ₹600.");
  });
  it("shows on the page every question and answer the markup carries", () => {
    const faqs = buildConditionCityFaq(input([d({ hospitalName: "Glisan", fee: 500, languages: ["Hindi"] })]));
    render(ConditionFaqSection({ title: "t", faqs }));
    for (const item of doctorFaqSchema(faqs).mainEntity) {
      expect(screen.getByText(item.name)).toBeTruthy();
      expect(screen.getByText(item.acceptedAnswer.text)).toBeTruthy();
    }
  });
});

describe("buildSpecialtyAreaFaq", () => {
  const sp = (doctors: Doctor[]) => ({ specialty: "Urologist", plural: "Urologists", where: "Line Bazaar, Purnea", doctors });
  it("has no questions when no doctor is listed", () => {
    expect(buildSpecialtyAreaFaq(sp([]))).toEqual([]);
  });
  it("asks and answers about the speciality in that part of town, from the listed doctors only", () => {
    const faqs = buildSpecialtyAreaFaq(sp([d({ name: "Dr A", hospitalName: "Glisan", fee: 500 })]));
    expect(faqs.map((f) => f.q)).toEqual([
      "Which Urologists are listed in Line Bazaar, Purnea?",
      "Where can I consult a Urologist in Line Bazaar, Purnea?",
      "What is the consultation fee for a Urologist in Line Bazaar, Purnea?",
      "How do I book a Urologist in Line Bazaar, Purnea?",
    ]);
    expect(faqs[0].a).toContain("1 doctor for Urologist in Line Bazaar, Purnea: Dr A (Urologist, Glisan)");
  });
});
