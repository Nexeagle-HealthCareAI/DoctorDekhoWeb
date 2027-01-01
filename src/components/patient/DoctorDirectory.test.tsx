import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import type { Doctor } from "@/data/patient";

// ── Mocks: the doctor list, the search-parse calls, analytics, and the doctor card ────────────
const doctors = vi.hoisted(() => ({ list: [] as unknown[] }));
const parse = vi.hoisted(() => ({ respond: (_input: unknown): unknown => ({}), calls: [] as unknown[] }));
const byName = vi.hoisted(() => ({ list: [] as unknown[], asked: [] as string[] }));

vi.mock("@/lib/api/hooks", () => ({
  usePaginatedDoctors: () => ({
    doctors: doctors.list, totalCount: doctors.list.length, isLoading: false, isFetchingNextPage: false,
    hasNextPage: false, fetchNextPage: vi.fn(), isError: false,
  }),
  useDoctorNameSearch: (words: string[]) => {
    if (words.length) byName.asked.push(words.join(" "));
    return { data: words.length ? byName.list : undefined };
  },
  useSmartSearch: () => ({
    isPending: false,
    mutate: (input: unknown, opts?: { onSuccess?: (v: unknown) => void }) => {
      parse.calls.push(input);
      const result = parse.respond(input);
      Promise.resolve().then(() => opts?.onSuccess?.(result));
    },
  }),
}));
vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn(), recordLead: vi.fn() }));
vi.mock("@/lib/geo", () => ({ haversineDistance: () => 1, getDrivingDistances: () => Promise.resolve({}) }));
vi.mock("./LocationSheet", () => ({ default: () => null }));
vi.mock("./DoctorCard", () => ({ default: ({ doctor }: { doctor: Doctor }) => <div data-testid="doctor">{doctor.name}</div> }));
vi.mock("@tanstack/react-query", () => ({ useIsRestoring: () => false }));

import DoctorDirectory from "./DoctorDirectory";
import { I18nProvider } from "@/lib/i18n/I18nContext";

const doctor = (id: string, name: string, specialtyId: string, specialty: string, focusAreas: string[]): Doctor =>
  ({ id, name, specialtyId, specialty, focusAreas, gradient: "", initials: "DR", qualifications: "MBBS", experienceYears: 10 } as unknown as Doctor);

const intent = (extra: Record<string, unknown> = {}) => ({
  specialtyId: null, specialtyIds: [], city: null, keywords: [], notConfigured: false, method: null, confidence: null,
  modelVersion: null, decision: null, emergency: null, clarify: null, reason: null, ...extra,
});

const show = (query: string) =>
  render(
    <I18nProvider>
      <DoctorDirectory city={null} coords={null} onNewPlace={() => {}} onAnywhere={() => {}} query={query} specialtyId="" />
    </I18nProvider>
  ) as unknown as { container: ReactNode };

beforeEach(() => {
  parse.calls = [];
  byName.list = [];
  byName.asked = [];
  doctors.list = [
    doctor("1", "Dr. Heart", "cardiology", "Cardiology", ["chest pain", "palpitations"]),
    doctor("2", "Dr. Emergency", "emergencymedicine", "Emergency Medicine", ["trauma"]),
  ];
});

describe("Doctor Dekho search page: emergency warning", () => {
  it("safety-checks symptom text that keyword-matched a doctor, and shows the banner above the same results", async () => {
    parse.respond = () => intent({ emergency: { reasons: ["Chest pain"], source: "router" } });
    show("chest pain");
    expect(await screen.findByRole("alert")).toHaveTextContent("This may be a medical emergency");
    expect(screen.getByRole("alert")).toHaveTextContent("Chest pain");
    expect(screen.getByRole("link", { name: /Call 108/ })).toHaveAttribute("href", "tel:108");
    expect(parse.calls).toEqual([{ query: "chest pain", safetyOnly: true }]);
    // keyword results unchanged: the cardiologist whose focus area matched is still listed
    expect(screen.getByText("Dr. Heart")).toBeInTheDocument();
  });

  it("shows no banner when the safety check finds no emergency", async () => {
    parse.respond = () => ({ ...intent(), safetyOnly: true });
    show("palpitations");
    await waitFor(() => expect(parse.calls).toHaveLength(1));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByText("Dr. Heart")).toBeInTheDocument();
  });

  it("shows the banner when the full router search (no keyword match) finds an emergency", async () => {
    parse.respond = () =>
      intent({ emergency: { reasons: ["Chest pain", "Breathlessness"], source: "router" }, specialtyId: "emergencymedicine", specialtyIds: ["emergencymedicine", "cardiology"] });
    show("seene mein tez dard aur saans nahi aa rahi");
    expect(await screen.findByRole("alert")).toHaveTextContent("Chest pain, Breathlessness");
    expect(parse.calls).toEqual(["seene mein tez dard aur saans nahi aa rahi"]);
    expect(screen.getByText("Dr. Emergency")).toBeInTheDocument();
  });

  it("adds the Tele-MANAS helpline for self-harm", async () => {
    parse.respond = () => intent({ emergency: { reasons: ["Suicidal thoughts / self-harm"], source: "router" } });
    show("mujhe marne ka mann kar raha hai");
    await screen.findByRole("alert");
    expect(screen.getByRole("link", { name: /Tele-MANAS 14416/ })).toHaveAttribute("href", "tel:14416");
  });

  it("does not show the self-harm helpline for other emergencies", async () => {
    parse.respond = () => intent({ emergency: { reasons: ["Chest pain"], source: "router" } });
    show("chest pain");
    await screen.findByRole("alert");
    expect(screen.queryByRole("link", { name: /Tele-MANAS/ })).not.toBeInTheDocument();
  });

  it("asks the router's age question and re-runs the search with the answer", async () => {
    doctors.list = [
      doctor("1", "Dr. Kids", "pediatrics", "Pediatrics", []),
      doctor("2", "Dr. General", "general", "General Physician", []),
    ];
    parse.respond = (input) =>
      typeof input === "object" && (input as { ageGroup?: string }).ageGroup === "child"
        ? intent({ decision: "answer", specialtyId: "pediatrics", specialtyIds: ["pediatrics"] })
        : intent({
            decision: "clarify", specialtyId: "pediatrics", specialtyIds: ["pediatrics", "general"],
            clarify: { kind: "age", question: "Yeh bachche ke liye hai ya bade ke liye?", options: [{ id: "child", label: "Bachcha" }, { id: "adult", label: "Bada" }] },
          });
    show("2 din se bukhar aur gale mein dard hai");
    expect(await screen.findByText("Yeh bachche ke liye hai ya bade ke liye?")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Bachcha" }));
    await waitFor(() => expect(screen.queryByText("Yeh bachche ke liye hai ya bade ke liye?")).not.toBeInTheDocument());
    expect(parse.calls).toContainEqual({ query: "2 din se bukhar aur gale mein dard hai", ageGroup: "child" });
    expect(screen.getByText("Dr. Kids")).toBeInTheDocument();
    expect(screen.queryByText("Dr. General")).not.toBeInTheDocument();
  });

  it("lets the patient switch to another of the router's specialty options", async () => {
    doctors.list = [
      doctor("1", "Dr. Brain", "neurology", "Neurology", []),
      doctor("2", "Dr. Ear", "ent", "ENT", []),
    ];
    parse.respond = () =>
      intent({
        decision: "clarify", specialtyId: "neurology", specialtyIds: ["neurology"],
        clarify: { kind: "specialty", question: "Inmein se kaunsa?", options: [{ id: "neurology", label: "Neurology" }, { id: "ent", label: "ENT" }] },
      });
    show("sir mein dard aur chakkar");
    expect(await screen.findByText("Dr. Brain")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Neurology" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "ENT" }));
    expect(await screen.findByText("Dr. Ear")).toBeInTheDocument();
    expect(screen.queryByText("Dr. Brain")).not.toBeInTheDocument();
  });

  it("suggests a General Physician when the router cannot match a specialty", async () => {
    doctors.list = [doctor("1", "Dr. General", "general", "General Physician", [])];
    parse.respond = () => intent({ decision: "abstain", specialtyId: "general", specialtyIds: ["general"], reason: "x" });
    show("hello kaise ho");
    expect(await screen.findByText(/A General Physician can assess it first/)).toBeInTheDocument();
    expect(screen.getByText("Dr. General")).toBeInTheDocument();
  });

  it("does not call the router for very short text", async () => {
    show("ent");
    await Promise.resolve();
    expect(parse.calls).toHaveLength(0);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("Doctor Dekho search page: a doctor's name", () => {
  it("finds 'dr avinash' as Dr. Avinash Kumar in the loaded list (title and dot aside)", async () => {
    doctors.list.push(doctor("3", "Dr. Avinash Kumar", "general", "General Physician", []));
    parse.respond = () => ({ ...intent(), safetyOnly: true });
    show("dr avinash");
    expect(await screen.findByText("Dr. Avinash Kumar")).toBeInTheDocument();
    expect(screen.queryByText("Dr. Heart")).not.toBeInTheDocument();
  });

  it("looks a name up in every city when the loaded list doesn't have it", async () => {
    byName.list = [doctor("9", "Dr. Avinash Kumar", "general", "General Physician", []),
      doctor("10", "Dr. Avinash Jha", "general", "General Physician", [])];
    parse.respond = () => intent({ filters: { kind: "name", doctorName: "avinash kumar", degree: null } });
    show("dr avinsahh kumar");
    expect(await screen.findByText("Dr. Avinash Kumar")).toBeInTheDocument();
    expect(screen.queryByText("Dr. Avinash Jha")).not.toBeInTheDocument();
    expect(byName.asked).toContain("avinash kumar");
  });

  it("shows a General Physician, and says why, when no such specialist is listed near the patient", async () => {
    doctors.list = [doctor("1", "Dr. General", "general", "General Physician", []), doctor("2", "Dr. Bone", "orthopedics", "Orthopedics", [])];
    parse.respond = () => intent({ decision: "answer", specialtyId: "gastroenterology", specialtyIds: ["gastroenterology"] });
    show("pet me dard");
    expect(await screen.findByText(/We have no specialist for this near you yet/)).toBeInTheDocument();
    expect(screen.getByText("Dr. General")).toBeInTheDocument();
    expect(screen.queryByText("Dr. Bone")).not.toBeInTheDocument();
  });

  it("does not send an eye problem to a General Physician", async () => {
    doctors.list = [doctor("1", "Dr. General", "general", "General Physician", [])];
    parse.respond = () => intent({ decision: "answer", specialtyId: "ophthalmology", specialtyIds: ["ophthalmology"] });
    show("aankh me dard");
    expect(await screen.findByText("No doctor found for this here")).toBeInTheDocument();
    expect(screen.queryByText("Dr. General")).not.toBeInTheDocument();
  });

  it("lists doctors who sit today before the rest", () => {
    doctors.list = [
      { ...doctor("1", "Dr. Later", "general", "General Physician", []), isAvailableToday: false, experienceYears: 30 },
      { ...doctor("2", "Dr. Today", "general", "General Physician", []), isAvailableToday: true, experienceYears: 2 },
    ];
    show("");
    expect(screen.getAllByTestId("doctor").map((e) => e.textContent)).toEqual(["Dr. Today", "Dr. Later"]);
  });
});

