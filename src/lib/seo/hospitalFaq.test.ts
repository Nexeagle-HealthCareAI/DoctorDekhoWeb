import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Doctor } from "@/data/patient";
import ConditionFaqSection from "@/components/patient/ConditionFaqSection";
import { doctorFaqSchema } from "@/lib/seo/doctorFaq";
import { buildHospitalFaq } from "./hospitalFaq";

const d = (o: Partial<Doctor>) => ({ name: "Dr A", specialty: "Urologist", languages: [], ...o }) as unknown as Doctor;
const H = "Glisan Hospital";

describe("buildHospitalFaq", () => {
  it("has no questions when no doctor is listed", () => {
    expect(buildHospitalFaq({ name: H, doctors: [] })).toEqual([]);
  });
  it("answers from the listed doctors and the hospital's own address", () => {
    const faqs = buildHospitalFaq({
      name: H,
      doctors: [
        d({ name: "Dr A", specialty: "Urologist", address: "Line Bazar", city: "Purnea", state: "Bihar", pincode: "854301", hospitalPhone: "+91 70000 00000", fee: 500, languages: ["Hindi"] }),
        d({ name: "Dr B", specialty: "Urologist", fee: 800, languages: ["Hindi", "Urdu"] }),
        d({ name: "Dr C", specialty: "ENT" }),
      ],
    });
    const all = faqs.map((f) => f.a).join(" ");
    expect(all).toContain("3 doctors at Glisan Hospital: Dr A (Urologist); Dr B (Urologist); Dr C (ENT)");
    expect(all).toContain("Urologist (2), ENT (1)");
    expect(all).toContain("Line Bazar, Purnea, Bihar 854301. Its phone number is +91 70000 00000.");
    expect(all).toContain("₹500 to ₹800");
    expect(all).toContain("Hindi, Urdu");
  });
  it("leaves out location, fee and language questions the data cannot answer", () => {
    const qs = buildHospitalFaq({ name: H, doctors: [d({})] }).map((f) => f.q).join("|");
    expect(qs).not.toMatch(/located|fees|languages/);
    expect(qs).toMatch(/Which doctors are available/);
    expect(qs).toMatch(/How do I book/);
  });
  it("shows on the page every question and answer the markup carries", () => {
    const faqs = buildHospitalFaq({ name: H, doctors: [d({ address: "Line Bazar", city: "Purnea", fee: 500, languages: ["Hindi"] })] });
    render(ConditionFaqSection({ title: "t", faqs }));
    for (const item of doctorFaqSchema(faqs).mainEntity) {
      expect(screen.getByText(item.name)).toBeTruthy();
      expect(screen.getByText(item.acceptedAnswer.text)).toBeTruthy();
    }
  });
});
