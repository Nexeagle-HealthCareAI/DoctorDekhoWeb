import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { I18nProvider } from "@/lib/i18n/I18nContext";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/doctors/x", useSearchParams: () => new URLSearchParams() }));
vi.mock("@/components/navigation/NavigationProvider", () => ({ useNavigation: () => ({ openNavigation: vi.fn() }) }));
vi.mock("@/components/AnalyticsTracker", () => ({ default: () => null }));
vi.mock("@/lib/location/usePatientPoint", () => ({ usePatientPoint: () => ({ point: null }) }));
vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn(), recordLead: vi.fn(), openConsentChoices: vi.fn() }));

import { doctors } from "@/data/patient";
import { recordLead } from "@/lib/analytics";
import DoctorOwnPage, { degrees } from "./DoctorOwnPage";

const bare = { ...doctors[0], name: "Dr. Sample Anand", about: "", focusAreas: [], languages: [], qualifications: "", experienceYears: 0, rating: undefined, reviewCount: undefined, fee: 400, discountedFee: undefined, hospitalId: "h1", hospitalName: "Sample City Hospital" };
const show = (over: object = {}, articles: Parameters<typeof DoctorOwnPage>[0]["articles"] = { list: [], writerPath: null }) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><I18nProvider>
    <DoctorOwnPage doctor={{ ...bare, ...over }} canonicalSlug="dr-sample-anand" faqs={[]} articles={articles} />
  </I18nProvider></QueryClientProvider>);

beforeEach(() => vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ isAvailable: false, windows: [] }) }))));

describe("a doctor's own page", () => {
  it("leaves out what the doctor's record does not hold, and never fills it in", () => {
    show();
    expect(screen.getByRole("heading", { level: 1, name: "Dr. Sample Anand" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Book a visit, ₹400" })).toBeInTheDocument();
    expect(screen.getByText("no ratings yet")).toBeInTheDocument();
    for (const gone of ["Training", /Patients come to/, /explains/]) expect(screen.queryByText(gone)).toBeNull();
    expect(screen.queryByText(/in practice/)).toBeNull();
    expect(screen.queryByText(/Next free/)).toBeNull();
  });

  it("says 'explains' only for articles the doctor wrote", () => {
    const a = { slug: "a", title: "Fever", path: "/health/conditions/a", minutes: 4, wrote: false };
    const { unmount } = show({}, { list: [a], writerPath: null });
    expect(screen.getByText("Health guides checked by Dr. Sample Anand")).toBeInTheDocument();
    expect(screen.queryByText("1 article")).toBeNull();
    unmount();
    show({}, { list: [{ ...a, wrote: true }], writerPath: null });
    expect(screen.getByText("Dr. Sample Anand explains")).toBeInTheDocument();
    expect(screen.getByText("1 article")).toBeInTheDocument();
  });

  it("counts one look for the hospital however often the same doctor's pages are opened", () => {
    vi.mocked(recordLead).mockClear();
    show({ id: "another-doctor" }).unmount();
    show({ id: "another-doctor" });
    expect(recordLead).toHaveBeenCalledTimes(1);
  });

  it("splits degrees at commas, not inside brackets", () => {
    expect(degrees("MBBS, MS (Surgery, Gold Medal), MCh")).toEqual(["MBBS", "MS (Surgery, Gold Medal)", "MCh"]);
  });
});
