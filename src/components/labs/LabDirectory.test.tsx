import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Lab } from "@/data/labs";
import { I18nProvider } from "@/lib/i18n/I18nContext";

vi.mock("@/components/patient/PatientTopBar", () => ({ default: () => null }));
vi.mock("@/components/patient/PatientFooter", () => ({ default: () => null }));
vi.mock("@/components/patient/LocationSheet", () => ({ default: () => null }));
vi.mock("@/lib/location/usePatientPoint", () => ({ usePatientPoint: () => ({ point: { lat: 25.78, lon: 87.47 } }) }));
import LabDirectory from "./LabDirectory";

const lab = (id: string, name: string, over: Partial<Lab> = {}): Lab => ({ id, hospitalId: "h", name, city: "Purnea", testCategories: [], ...over });
const names = () => screen.getAllByRole("link").map((a) => a.textContent);

describe("LabDirectory", () => {
  it("lists the nearest lab first, and finds one by a test it does", () => {
    render(<I18nProvider><LabDirectory labs={[lab("1", "Far Lab", { latitude: 26.1, longitude: 87.95, testCategories: ["Thyroid"] }), lab("2", "No Pin Lab"), lab("3", "Near Lab", { latitude: 25.79, longitude: 87.48 })]} /></I18nProvider>);
    expect(names().map((n) => n?.slice(0, 4))).toEqual(["Near", "Far ", "No P"]);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "thyroid" } });
    expect(names()).toHaveLength(1);
  });
  it("says so when no lab is listed, and points to the hospitals", () => {
    render(<I18nProvider><LabDirectory labs={[]} /></I18nProvider>);
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/hospitals");
  });
});
