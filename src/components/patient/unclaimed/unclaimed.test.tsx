import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Unclaimed doctors on Doctor Dekho: the request form (only the doctor's OPD days, consent before sending, never "Book"), the
// answer page a WhatsApp button opens (opening it changes nothing; "I went" then asks the private feedback), and the helpers.

const auth = vi.hoisted(() => ({ state: { isLoggedIn: true, isLoading: false, mobile: "9876500011", refetch: vi.fn() } }));
vi.mock("@/hooks/usePatientAuth", () => ({ usePatientAuth: () => auth.state }));
vi.mock("@/lib/i18n/I18nContext", () => ({ useTranslation: () => ({ locale: "hi", t: (k: string) => k }) }));
vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn(), getOrCreateSessionId: () => "s1" }));
vi.mock("@/components/patient/PhoneVerification", () => ({ default: () => <div>Verify your number</div> }));

import RequestPanel from "./RequestPanel";
import AnswerClient from "./AnswerClient";
import ClaimClient from "./ClaimClient";
import { nextOpdDates, opdText, type UnclaimedChamber } from "@/lib/api/unclaimed";

const chamber: UnclaimedChamber = {
  chamberId: "c1", isPrimary: true, walkInMode: "both", fee: 400, freeFollowUpDays: 7,
  days: [{ day: "Mon", from: "17:00", to: "20:00" }, { day: "Wed", from: "17:00", to: "20:00" }],
  clinic: { clinicId: "k1", name: "Seemanchal Nursing Home", kind: "clinic", city: "Purnea", has24x7Emergency: false, hasAmbulance: false, hasLab: false, hasXray: false, hasPharmacy: false, pmjayEmpanelled: false },
};

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  auth.state = { isLoggedIn: true, isLoading: false, mobile: "9876500011", refetch: vi.fn() };
});
afterEach(() => vi.unstubAllGlobals());

const json = (status: number, body: unknown) => Promise.resolve({ ok: status < 400, status, json: async () => body });

describe("Request panel", () => {
  it("offers only OPD days and sends the request with the consent the patient saw", async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(() => json(200, { reference: "DD-7K3Q", promise: "by 1:00 pm today" }));
    render(<RequestPanel doctorId="d1" doctorName="Dr. S. Rahman" chambers={[chamber]} />);
    expect(screen.queryByText(/Book Appointment/)).not.toBeInTheDocument();
    const days = screen.getAllByRole("button", { pressed: false }).filter((b) => /Mon|Wed/.test(b.textContent ?? ""));
    expect(days.length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /^Tue/ })).not.toBeInTheDocument();

    await user.click(days[0]);
    await user.click(screen.getByRole("button", { name: /Evening/ }));
    await user.type(screen.getByLabelText(/Patient’s name/), "Rukhsana Kumari");
    await user.click(screen.getByRole("button", { name: "Send request" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/agree/);
    expect(fetchMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Send request" }));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/public/unclaimed/requests");
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ doctorId: "d1", chamberId: "c1", preferredSlot: "evening", patientName: "Rukhsana Kumari", consent: true, language: "hi" });
    expect(body.consentText).toMatch(/only for this request/);
    expect(await screen.findByRole("status")).toHaveTextContent(/DD-7K3Q/);
  });

  it("asks a signed-out patient to verify their number first", () => {
    auth.state = { ...auth.state, isLoggedIn: false };
    render(<RequestPanel doctorId="d1" doctorName="Dr. S. Rahman" chambers={[chamber]} />);
    expect(screen.getByText("Verify your number")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send request" })).not.toBeInTheDocument();
  });
});

describe("Answer page from WhatsApp", () => {
  const view = {
    reference: "DD-7K3Q", doctorId: "d1", doctorName: "Dr. S. Rahman", clinicName: "Seemanchal Nursing Home", clinicCity: "Purnea", status: "confirmed",
    preferredDate: "2026-12-02T00:00:00", preferredSlot: "evening", confirmedDate: "2026-12-02T00:00:00", confirmedTime: "17:30",
    canAnswer: ["went", "didnt_go"], feedbackGiven: false,
  };

  it("changes nothing on opening; 'Yes, I went' then asks two private questions", async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation((_url: string, init?: { method?: string; body?: string }) =>
      init?.method === "POST" ? json(200, { status: "visited" }) : json(200, { request: view, alternatives: [] }));
    render(<AnswerClient token="tok.sig1234567" action="went" />);
    await user.click(await screen.findByRole("button", { name: "Yes, I went" }));
    expect(fetchMock.mock.calls.filter(([, i]) => i?.method === "POST")).toHaveLength(1);
    expect(JSON.parse(fetchMock.mock.calls.find(([, i]) => i?.method === "POST")![1].body)).toEqual({ action: "went" });

    expect(screen.getByText(/never shown on Doctor Dekho/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Not good" }));
    await user.click(screen.getByRole("button", { name: "Send" }));
    const last = fetchMock.mock.calls.filter(([, i]) => i?.method === "POST").pop()!;
    expect(JSON.parse(last[1].body)).toEqual({ action: "feedback", overall: "not_good", onTime: null });
  });

  it("says so when a link is no longer valid", async () => {
    fetchMock.mockImplementation(() => json(404, { message: "This link is not valid." }));
    render(<AnswerClient token="bad.token12345" action="went" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("This link is not valid.");
  });
});

describe("helpers", () => {
  it("writes OPD days plainly and finds the next OPD dates", () => {
    expect(opdText(chamber.days)).toBe("Mon, Wed 5:00 pm – 8:00 pm");
    expect(opdText([])).toMatch(/call the clinic/);
    // From Monday 30 Nov 2026, 11 am India time: Mon 30, Wed 2, Mon 7…
    const dates = nextOpdDates(chamber.days, new Date("2026-11-30T05:30:00Z"), 3).map((d) => d.toISOString().slice(0, 10));
    expect(dates).toEqual(["2026-11-30", "2026-12-02", "2026-12-07"]);
  });
});

describe("Claiming a profile", () => {
  const fetchMock = vi.fn();
  beforeEach(() => { fetchMock.mockReset(); vi.stubGlobal("fetch", fetchMock); });
  afterEach(() => { vi.unstubAllGlobals(); });
  const reply = (status: number, data: unknown) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(data) });

  it("sends the code to the clinic's number on file, never one the person types", async () => {
    const user = userEvent.setup();
    fetchMock.mockReturnValueOnce(reply(200, { claimId: "c1", status: "code_sent", sentTo: "98••••0011" })).mockReturnValueOnce(reply(200, { status: "verified" }));
    render(<ClaimClient doctorId="d1" doctorName="Dr. S. Rahman" clinicName="Seemanchal Nursing Home" profileHref="/doctors/dr-s-rahman" />);
    expect(screen.queryByLabelText(/mobile|phone/i)).not.toBeInTheDocument();
    await user.click(screen.getByLabelText(/I work at the clinic/));
    await user.type(screen.getByLabelText("Your name"), "Imran");
    await user.type(screen.getByLabelText("Registration number"), "BMC 41872");
    await user.click(screen.getByRole("button", { name: "Send the code to the clinic" }));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/public/unclaimed/doctors/d1/claim");
    expect(JSON.parse(init.body)).toMatchObject({ claimantName: "Imran", claimantRole: "clinic_staff", registrationNumber: "BMC 41872", wantsOneHms: true });
    expect(await screen.findByText("98••••0011")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Code"), "12a3456");
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    expect(fetchMock.mock.calls[1][0]).toBe("/api/public/unclaimed/claims/c1/verify");
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ code: "123456", requestLinksConsent: true });
    expect(await screen.findByRole("status")).toHaveTextContent(/check your registration and call the clinic once/);
  });

  it("tells a clinic without a mobile on file that the team will call", async () => {
    const user = userEvent.setup();
    fetchMock.mockReturnValueOnce(reply(200, { claimId: "c2", status: "needs_call", sentTo: null }));
    render(<ClaimClient doctorId="d1" doctorName="Dr. S. Rahman" profileHref="/doctors/dr-s-rahman" />);
    await user.type(screen.getByLabelText("Your name"), "Dr. Rahman");
    await user.click(screen.getByRole("button", { name: "Send the code to the clinic" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/Our team will call the clinic/);
  });
});
