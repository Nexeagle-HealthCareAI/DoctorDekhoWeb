import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { createElement } from "react";
import type { Doctor } from "@/data/patient";
import DoctorFaqSection from "@/components/patient/DoctorFaqSection";
import { buildDoctorFaq, doctorFaqSchema, doctorWebPageSchema } from "./doctorFaq";

const full = {
  id: "d1", name: "Dr. Md Taquedis Noori", specialty: "Urology", qualifications: "MBBS, MS(Gen. Surgery), MCh Urology", experienceYears: 9,
  hospitalName: "Glisan Akbari Super Speciality Hospital", address: "Line Bazar", city: "Purnea", fee: 1500,
  focusAreas: ["Kidney stones", "Prostate"], languages: ["Hindi", "English"],
} as Doctor;
const bare = { id: "d2", name: "Dr. B", specialty: "Urology", qualifications: "", experienceYears: 0, city: "", focusAreas: [], languages: [] } as unknown as Doctor;
const qs = (d: Doctor) => buildDoctorFaq(d).map((f) => f.q);

describe("buildDoctorFaq", () => {
  it("answers from the doctor's own record", () => {
    const faq = buildDoctorFaq(full);
    expect(faq.find((f) => f.q.startsWith("Who is"))?.a).toBe(
      "Dr. Md Taquedis Noori specialises in Urology (MBBS, MS(Gen. Surgery), MCh Urology) with 9+ years of experience, and consults at Glisan Akbari Super Speciality Hospital, Purnea."
    );
    expect(faq.find((f) => f.q.startsWith("Where"))?.a).toBe("Dr. Md Taquedis Noori consults at Glisan Akbari Super Speciality Hospital, Line Bazar, Purnea.");
    expect(faq.find((f) => f.q.includes("fee"))?.a).toBe("Dr. Md Taquedis Noori's consultation fee is ₹1,500.");
    expect(faq.find((f) => f.q.includes("conditions"))?.a).toContain("Kidney stones, Prostate");
    expect(faq.find((f) => f.q.includes("languages"))?.a).toBe("Dr. Md Taquedis Noori speaks Hindi, English.");
  });

  it("says the discounted fee only when a discount is active", () => {
    const a = buildDoctorFaq({ ...full, discountPercent: 20, discountedFee: 1200 }).find((f) => f.q.includes("fee"))!.a;
    expect(a).toBe("Dr. Md Taquedis Noori's consultation fee is ₹1,500. It is currently ₹1,200 after a 20% discount.");
  });

  it("leaves out a question it has no data for, and never fills in", () => {
    expect(qs(bare)).toEqual(["Who is Dr. B?", "How do I book an appointment with Dr. B?"]);
    expect(buildDoctorFaq(bare)[0].a).toBe("Dr. B specialises in Urology.");
    expect(qs({ ...bare, fee: 0 })).not.toContain("What is Dr. B's consultation fee?");
  });

  it("words a kind of doctor apart from the conditions treated", () => {
    const faq = buildDoctorFaq({ ...full, focusAreas: ["Andrologist", "Laproscopic and kidney Transplant Surgeon", "Kidney stones"] });
    expect(faq.find((f) => f.q.startsWith("What else"))?.a).toBe("Dr. Md Taquedis Noori also works as Andrologist, Laparoscopic and kidney Transplant Surgeon.");
    expect(faq.find((f) => f.q.includes("conditions"))?.a).toBe("Dr. Md Taquedis Noori commonly treats Kidney stones.");
  });

  it("always explains how to book", () => {
    expect(qs(full).at(-1)).toBe("How do I book an appointment with Dr. Md Taquedis Noori?");
  });
});

describe("the markup and the page say the same thing", () => {
  it("shows every question and answer that the FAQPage markup carries", () => {
    const faqs = buildDoctorFaq(full);
    const schema = doctorFaqSchema(faqs);
    expect(schema["@type"]).toBe("FAQPage");
    render(createElement(DoctorFaqSection, { doctorName: full.name, faqs }));
    for (const item of schema.mainEntity) {
      expect(screen.getByText(item.name)).toBeTruthy();
      expect(screen.getByText(item.acceptedAnswer.text)).toBeTruthy();
    }
  });

  it("shows nothing, and so marks up nothing, when there are no questions", () => {
    const { container } = render(createElement(DoctorFaqSection, { doctorName: "x", faqs: [] }));
    expect(container.innerHTML).toBe("");
  });
});

describe("doctorWebPageSchema", () => {
  it("describes the page as about the doctor's own entity", () => {
    const s = doctorWebPageSchema({ url: "https://x.test/doctors/dr-b", name: "Dr. B — Urology", physicianId: "https://x.test/doctors/dr-b#physician", siteUrl: "https://x.test" });
    expect(s["@type"]).toBe("MedicalWebPage");
    expect(s.about).toEqual({ "@id": "https://x.test/doctors/dr-b#physician" });
  });
});
