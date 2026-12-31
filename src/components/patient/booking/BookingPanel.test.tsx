import { useEffect } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Doctor } from "@/data/patient";
import { indiaDate, type WindowId } from "@/lib/visit/timeWindows";

const api = vi.hoisted(() => ({ sent: [] as Record<string, unknown>[], reply: { reference: "APT-1" as string | null, notConfigured: false }, saved: [] as string[] }));
vi.mock("@/lib/api/hooks", () => ({
  useDoctorAvailability: () => ({ data: { isAvailable: true, windows: [{ label: "", startTime: "09:00:00", endTime: "12:00:00" }], notConfigured: false }, isLoading: false, isError: false }),
  useCreateAppointment: () => ({ mutateAsync: async (b: Record<string, unknown>) => { api.sent.push(b); return api.reply; } }),
}));
const account = vi.hoisted(() => ({ isLoggedIn: false, mobile: undefined as string | undefined, me: undefined as unknown, members: [] as unknown[] }));
vi.mock("@/hooks/usePatientAuth", () => ({ usePatientAuth: () => account }));
vi.mock("@/hooks/usePatientProfile", () => ({ usePatientProfile: () => ({ data: account.me }) }));
vi.mock("@/hooks/useFamilyMembers", () => ({ useFamilyMembers: () => ({ members: account.members }) }));
vi.mock("@/hooks/useGuestAppointments", () => ({ useGuestAppointments: () => ({ addAppointment: (r: string) => api.saved.push(r) }) }));
vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn() }));
vi.mock("@/lib/pwaInstall", () => ({ reportEngagement: vi.fn() }));
vi.mock("@/components/navigation/NavigationProvider", () => ({ useNavigation: () => ({ openNavigation: vi.fn() }) }));
vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

import { BookingProvider, useBooking } from "./BookingContext";
import { I18nProvider } from "@/lib/i18n/I18nContext";

const doctor = { id: "d1", name: "Dr. Test", specialtyId: "general", specialty: "General Physician", hospitalName: "City Hospital", city: "Purnea", fee: 400 } as unknown as Doctor;
const tomorrow = indiaDate(1);

function Press({ date, windowId }: { date?: string; windowId?: WindowId }) {
  const { choose } = useBooking();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => choose(doctor, date, windowId), []);
  return null;
}
const show = (date?: string, windowId?: WindowId) => render(<I18nProvider><BookingProvider><Press date={date} windowId={windowId} /></BookingProvider></I18nProvider>);
const send = () => userEvent.click(screen.getByRole("button", { name: "Send booking request" }));

async function fill() {
  await userEvent.type(screen.getByLabelText("Patient's name"), "Sunita Devi");
  await userEvent.type(screen.getByLabelText("Age"), "52");
  await userEvent.type(screen.getByLabelText("Mobile number, for WhatsApp"), "9812345678");
}

beforeEach(() => { Object.assign(account, { isLoggedIn: false, mobile: undefined, me: undefined, members: [] }); window.sessionStorage.clear(); api.sent = []; api.saved = []; api.reply = { reference: "APT-1", notConfigured: false }; });

describe("booking a visit", () => {
  it("offers only the hours the doctor sits, then asks for the patient", async () => {
    show();
    await userEvent.click(screen.getByRole("button", { name: /Tomorrow/ }));
    expect(screen.queryByRole("button", { name: "6–9 pm" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "9–12" }));
    expect(screen.getByRole("heading", { name: "Tomorrow, 9–12" })).toBeInTheDocument();
    expect(screen.getByLabelText("Patient's name")).toBeInTheDocument();
  });

  it("asks for the sex when booking for oneself, and never guesses it", async () => {
    show(tomorrow, "morning");
    for (const s of ["Female", "Male", "Other"]) expect(screen.getByRole("button", { name: s })).toHaveAttribute("aria-pressed", "false");
    await fill();
    await send();
    expect(screen.getByText("Please select the patient's sex.")).toBeInTheDocument();
    expect(api.sent).toHaveLength(0);
  });

  it("sends the request, shows the hospital's reference, and asks for no rating", async () => {
    show(tomorrow, "morning");
    await userEvent.click(screen.getByRole("button", { name: "Mother" }));
    await fill();
    await send();
    expect(await screen.findByText("Request sent to the hospital")).toBeInTheDocument();
    expect(screen.getByText(/APT-1/)).toBeInTheDocument();
    expect(api.saved).toEqual(["APT-1"]);
    expect(api.sent[0]).toMatchObject({
      doctorId: "d1", preferredDate: tomorrow, reason: "Preferred window: Morning (9–12) | Booked by family, for: Mother",
      patient: { fullName: "Sunita Devi", mobile: "9812345678", age: 52, sex: "Female" },
    });
    expect(screen.queryByText(/How was your/)).not.toBeInTheDocument();
  });

  it("never says it was sent when the hospital's system gave no reference", async () => {
    api.reply = { reference: null, notConfigured: false };
    show(tomorrow, "morning");
    await userEvent.click(screen.getByRole("button", { name: "Mother" }));
    await fill();
    await send();
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("couldn't be submitted"));
    expect(screen.getByLabelText("Patient's name")).toHaveValue("Sunita Devi");
    expect(api.saved).toEqual([]);
  });

  describe("signed in, with a saved family", () => {
    const signIn = () => Object.assign(account, {
      isLoggedIn: true, mobile: "9800000001", me: { fullName: "Ravi Kumar", age: 40, ageUnit: "Y", sex: "Male" },
      members: [{ memberId: "m1", firstName: "Sunita", fullName: "Sunita Devi", relation: "Mother", age: 62, ageUnit: "Y", sex: "Female" }, { memberId: "m2", firstName: "Ayaan", fullName: "Ayaan Kumar", relation: "Son", age: 7, ageUnit: "M", sex: "Male" }],
    });

    it("fills in the patient, and changes everything when another person is chosen", async () => {
      signIn();
      show(tomorrow, "morning");
      expect(screen.getByLabelText("Patient's name")).toHaveValue("Ravi Kumar");
      expect(screen.getByLabelText("Mobile number, for WhatsApp")).toHaveValue("9800000001");
      await userEvent.click(screen.getByRole("button", { name: "Sunita" }));
      expect(screen.getByLabelText("Patient's name")).toHaveValue("Sunita Devi");
      expect(screen.getByLabelText("Age")).toHaveValue("62");
      expect(screen.getByRole("button", { name: "Female" })).toHaveAttribute("aria-pressed", "true");
      await userEvent.click(screen.getByRole("button", { name: "Someone else" }));
      expect(screen.getByLabelText("Patient's name")).toHaveValue("");
      for (const s of ["Female", "Male", "Other"]) expect(screen.getByRole("button", { name: s })).toHaveAttribute("aria-pressed", "false");
    });

    it("books a baby in months, starting from Book for Ayaan", async () => {
      signIn();
      window.sessionStorage.setItem("dd_book_for", JSON.stringify({ id: "m2", name: "Ayaan" }));
      show(tomorrow, "morning");
      expect(screen.getByLabelText("Patient's name")).toHaveValue("Ayaan Kumar");
      expect(screen.getByRole("button", { name: "months" })).toHaveAttribute("aria-pressed", "true");
      await send();
      await screen.findByText("Request sent to the hospital");
      expect(api.sent[0]).toMatchObject({ patient: { fullName: "Ayaan Kumar", age: 7, ageUnit: "M", sex: "Male" }, reason: expect.stringContaining("for: Son") });
      expect(window.sessionStorage.getItem("dd_book_for")).toBeNull();
    });
  });
});
