import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Unclaimed doctors on Doctor Dekho: the request form (only the doctor's OPD days, consent before sending, never "Book"), the
// answer page a WhatsApp button opens (opening it changes nothing; "I went" then asks the private feedback), and the helpers.

const auth = vi.hoisted(() => ({ state: { isLoggedIn: true, isLoading: false, mobile: "9876500011", refetch: vi.fn() } }));
vi.mock("@/hooks/usePatientAuth", () => ({ usePatientAuth: () => auth.state }));
vi.mock("@/lib/i18n/I18nContext", () => ({ useTranslation: () => ({ locale: "hi", t: (k: string) => k }) }));
vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn(), getOrCreateSessionId: () => "s1" }));
vi.mock("@/components/patient/PhoneVerification", () => ({ default: () => <div>Verify your number</div> }));

import RequestPanel, { cleanMobile } from "./RequestPanel";
import AnswerClient from "./AnswerClient";
import ClaimClient from "./ClaimClient";
import { firstChoice, nextOpdDates, opdText, requestStep, slotsFor, type UnclaimedChamber } from "@/lib/api/unclaimedShared";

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
  it("picks the next OPD day and its time of day, and sends with one tap that is the agreement", async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation((url: string) => (url.endsWith("/requests/mine")
      ? json(200, [{ reference: "DD-7K3Q", status: "confirmed", clinicName: "Seemanchal Nursing Home", confirmedDate: "2026-12-02T00:00:00", confirmedTime: "17:30", tokenNote: "Token 12" }])
      : json(200, { reference: "DD-7K3Q", promise: "by 1:00 pm today" })));
    render(<RequestPanel doctorId="d1" doctorName="Dr. S. Rahman" chambers={[chamber]} />);
    expect(screen.queryByText(/Book Appointment/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Tue/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { pressed: true }).map((b) => b.textContent)).toEqual([expect.stringMatching(/Mon|Wed/), expect.stringMatching(/Evening/)]);
    // A 5–8 pm OPD offers only the evening.
    expect(screen.queryByRole("button", { name: /Morning/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Afternoon/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.getByText(/only for this request/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Agree and send request" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/name/);
    expect(fetchMock).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Patient’s name/), "Rukhsana Kumari");
    await user.click(screen.getByRole("button", { name: "Agree and send request" }));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/public/unclaimed/requests");
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ doctorId: "d1", chamberId: "c1", preferredSlot: "evening", patientName: "Rukhsana Kumari", consent: true, language: "hi" });
    expect(body.preferredDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(body.consentText).toMatch(/only for this request/);
    const tracker = await screen.findByRole("status", { name: "Request DD-7K3Q" });
    expect(await within(tracker).findByText(/Wed,? 2 Dec, 5:30 pm · Token 12/)).toBeInTheDocument();
    expect(localStorage.getItem("dd.patientName")).toBe("Rukhsana Kumari");
  });

  it("picks today only while the doctor is still sitting, and knows each step", () => {
    // Monday 30 Nov 2026: at 11 am the evening sitting is still ahead; at 8 pm it is over, so Wednesday.
    expect(firstChoice(chamber.days, new Date("2026-11-30T05:30:00Z"))).toEqual({ date: "2026-11-30", slot: "evening" });
    expect(firstChoice(chamber.days, new Date("2026-11-30T14:30:00Z"))).toEqual({ date: "2026-12-02", slot: "evening" });
    expect(requestStep("calling")).toEqual({ step: 2 });
    expect(requestStep("declined")).toEqual({ step: 2, end: "declined" });
  });

  it("lets a signed-out patient send with a name and mobile number, no WhatsApp code", async () => {
    auth.state = { ...auth.state, isLoggedIn: false };
    const user = userEvent.setup();
    fetchMock.mockImplementation(() => json(200, { reference: "DD-9P2M", promise: "by 1:00 pm today" }));
    localStorage.removeItem("dd.patientName");
    render(<RequestPanel doctorId="d1" doctorName="Dr. S. Rahman" chambers={[chamber]} />);
    expect(screen.queryByText("Verify your number")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(/Patient’s name/), "Rukhsana Kumari");
    await user.click(screen.getByRole("button", { name: "Agree and send request" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/10-digit mobile/);
    expect(fetchMock).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Mobile number/), "+91 98765 00011");
    await user.click(screen.getByRole("button", { name: "Agree and send request" }));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/public/unclaimed/requests/by-phone");
    expect(JSON.parse(init.body)).toMatchObject({ patientName: "Rukhsana Kumari", mobile: "9876500011", consent: true });
    const done = await screen.findByRole("status", { name: "Request DD-9P2M" });
    expect(within(done).getByText(/will call you on/)).toHaveTextContent("98765 00011");
    // No tracker: it needs a signed-in patient.
    expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith("/requests/mine"))).toBe(false);
  });

  it("still offers WhatsApp verification to a signed-out patient who wants it", async () => {
    auth.state = { ...auth.state, isLoggedIn: false };
    const user = userEvent.setup();
    render(<RequestPanel doctorId="d1" doctorName="Dr. S. Rahman" chambers={[chamber]} />);
    await user.click(screen.getByRole("button", { name: /Verify your number instead/ }));
    expect(screen.getByText("Verify your number")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Send without WhatsApp" }));
    expect(screen.getByLabelText(/Mobile number/)).toBeInTheDocument();
  });

  it("reads a mobile number however it is typed", () => {
    expect(cleanMobile("98765 00011")).toBe("9876500011");
    expect(cleanMobile("+91-98765-00011")).toBe("9876500011");
    expect(cleanMobile("09876500011")).toBe("9876500011");
    expect(cleanMobile("12345")).toBeNull();
    expect(cleanMobile("1234567890")).toBeNull();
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

  it("after 'I went' asks for a Google review the same way whatever the private answers were", async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation((url: string, init?: { method?: string }) =>
      url === "/api/google-review" ? json(200, { url: "https://search.google.com/local/writereview?placeid=EXAMPLE" })
        : init?.method === "POST" ? json(200, { status: "visited" }) : json(200, { request: view, alternatives: [] }));
    render(<AnswerClient token="tok.sig1234567" action="went" />);
    await user.click(await screen.findByRole("button", { name: "Yes, I went" }));
    expect(screen.queryByRole("link", { name: /googleReview.button/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Not good" }));
    await user.click(screen.getByRole("button", { name: "Send" }));
    const link = await screen.findByRole("link", { name: /googleReview.button/ });
    expect(link).toHaveAttribute("href", "https://search.google.com/local/writereview?placeid=EXAMPLE");
    expect(screen.getByText("googleReview.body")).toBeInTheDocument();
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

  it("does not offer today once the OPD is over", () => {
    // Monday 30 Nov 2026, 10:30 pm India time: the 5–8 pm session has ended, so the first date is Wednesday.
    const dates = nextOpdDates(chamber.days, new Date("2026-11-30T17:00:00Z"), 2).map((d) => d.toISOString().slice(0, 10));
    expect(dates).toEqual(["2026-12-02", "2026-12-07"]);
  });

  it("offers only the times of day the doctor sits", () => {
    expect(slotsFor([{ from: "17:00", to: "20:00" }])).toEqual(["evening"]);
    expect(slotsFor([{ from: "10:00", to: "14:00" }])).toEqual(["morning", "afternoon"]);
    expect(slotsFor([])).toEqual(["morning", "afternoon", "evening"]);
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
    await user.click(screen.getByText(/Registration or corrections/));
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

  it("asks the doctor for the registration number up front", async () => {
    const user = userEvent.setup();
    render(<ClaimClient doctorId="d1" doctorName="Dr. S. Rahman" clinicName="Seemanchal Nursing Home" profileHref="/doctors/dr-s-rahman" />);
    expect(screen.getByLabelText("Registration number")).toBeVisible();
    await user.type(screen.getByLabelText("Your name"), "Dr. Rahman");
    await user.click(screen.getByRole("button", { name: "Send the code to the clinic" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Please give your registration number.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("tells a clinic without a mobile on file that the team will call", async () => {
    const user = userEvent.setup();
    fetchMock.mockReturnValueOnce(reply(200, { claimId: "c2", status: "needs_call", sentTo: null }));
    render(<ClaimClient doctorId="d1" doctorName="Dr. S. Rahman" profileHref="/doctors/dr-s-rahman" />);
    await user.type(screen.getByLabelText("Your name"), "Dr. Rahman");
    await user.type(screen.getByLabelText("Registration number"), "BMC 41872");
    await user.click(screen.getByRole("button", { name: "Send the code to the clinic" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/Our team will call the clinic/);
  });
});
