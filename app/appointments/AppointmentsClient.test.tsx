import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { I18nProvider } from "@/lib/i18n/I18nContext";
import { indiaDate } from "@/lib/visit/timeWindows";

const auth = vi.hoisted(() => ({ isLoggedIn: true, mobile: "9800000001", isLoading: false, appointments: [] as unknown[] }));
const device = vi.hoisted(() => ({ entries: [] as unknown[], isLoaded: true }));
vi.mock("next/navigation", () => ({ usePathname: () => "/appointments", useRouter: () => ({ push: vi.fn(), back: vi.fn() }) }));
vi.mock("@/components/patient/PatientTopBar", () => ({ default: () => null }));
vi.mock("@/hooks/usePatientAuth", () => ({ usePatientAuth: () => auth }));
vi.mock("@/hooks/useGuestAppointments", () => ({ useGuestAppointments: () => device }));

import AppointmentsClient from "./AppointmentsClient";

const visit = (id: string, doctorName: string, day: number, status: string) =>
  ({ appointmentId: id, doctorName, hospitalName: "City Hospital", apptDate: `${indiaDate(day)}T00:00:00`, startAt: `${indiaDate(day)}T00:00:00`, status, statusCode: "" });
const show = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><I18nProvider><AppointmentsClient /></I18nProvider></QueryClientProvider>);

beforeEach(() => {
  Object.assign(auth, { isLoggedIn: true, appointments: [] });
  device.entries = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string) => ({
    ok: true,
    json: async () => url.endsWith("/visit")
      ? { visit: { appointmentId: "c", doctorId: "d", doctorName: "Dr. Done", canRate: true } }
      : { appointment: visit("g", "Dr. Guest", 1, "Pending Confirmation") },
  })));
});

describe("My visits", () => {
  it("lists what is coming first, and does not show a time the hospital has not agreed", async () => {
    auth.appointments = [visit("p", "Dr. Past", -9, "Confirmed"), visit("b", "Dr. Later", 3, "Confirmed"), visit("a", "Dr. Soon", 1, "Pending Confirmation")];
    show();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Dr. Soon", "Dr. Later", "Dr. Past"]);
    expect(screen.getByText("Request sent. The hospital will confirm the time.")).toBeInTheDocument();
    expect(screen.getAllByText(/am|pm/i, { selector: "p" })).toHaveLength(1);
  });

  it("asks for a rating only after the visit is done", async () => {
    auth.appointments = [visit("a", "Dr. Soon", 1, "Confirmed"), visit("c", "Dr. Done", -2, "Completed")];
    show();
    expect(await screen.findByRole("radiogroup", { name: /Dr. Done/ })).toBeInTheDocument();
    expect(screen.getAllByRole("radiogroup")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Book again" })).toHaveAttribute("href", "/?q=Dr.%20Done");
  });

  it("keeps bookings made under another number apart from the signed-in person's own", async () => {
    device.entries = [{ appointmentId: "g", mobile: "9111111111", bookedAt: "" }, { appointmentId: "x", mobile: "9800000001", bookedAt: "" }];
    show();
    expect(await screen.findByText("Dr. Guest")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Booked from this phone with another number" })).toBeInTheDocument();
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  });
});
