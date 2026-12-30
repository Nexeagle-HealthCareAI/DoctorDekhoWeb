import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
const api = vi.hoisted(() => ({ updateProfile: vi.fn(), uploadImage: vi.fn() }));
vi.mock("@/lib/contributor/client", () => ({ contributorApi: api, ApiError: class extends Error {} }));

import ProfileForm from "./ProfileForm";
import type { ContributorMe } from "@/lib/contributor/types";

const me = (over: Partial<ContributorMe> = {}): ContributorMe => ({
  id: "3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90", role: "WRITER", fullName: "Neha Verma", mobileMasked: "+91 98••• ••127", status: "VERIFIED",
  speciality: null, qualification: null, roleTitle: "Product engineer", organisation: "Northfield", registrationNumber: null, registrationCouncil: null, rejectReason: null, ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  api.updateProfile.mockImplementation(async (p: object) => ({ ...me(), ...p, orcidId: "0000-0002-1825-0097" }));
});

describe("ProfileForm", () => {
  it("draws the card readers will see as the person types", async () => {
    render(<ProfileForm me={me()} hasPublicPage={false} />);
    const card = within(screen.getByLabelText("How readers see you"));
    expect(card.getByText("Neha Verma")).toBeInTheDocument();
    expect(card.getByText("Product engineer, Northfield")).toBeInTheDocument();
    expect(card.getByText("Verified by NexEagle")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/About you/), "I build hospital software.");
    expect(card.getByText("I build hospital software.")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("LinkedIn"), "linkedin.com/in/neha");
    expect(card.getByText("LinkedIn")).toBeInTheDocument();
    expect(screen.getByText(/opens when your first article is published/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /See my public page/ })).toBeNull();
  });

  it("saves the profile and shows each link as it was saved", async () => {
    render(<ProfileForm me={me()} hasPublicPage />);
    await userEvent.type(screen.getByLabelText(/About you/), "About me.");
    await userEvent.type(screen.getByLabelText("ORCID iD"), "https://orcid.org/0000-0002-1825-0097");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledWith(expect.objectContaining({ bio: "About me.", orcidId: "https://orcid.org/0000-0002-1825-0097", linkedInUrl: "" })));
    await waitFor(() => expect(screen.getByLabelText("ORCID iD")).toHaveValue("0000-0002-1825-0097"));
    expect(toast.success).toHaveBeenCalled();
    expect(screen.getByRole("link", { name: /See my public page/ })).toHaveAttribute("href", "/writers/neha-verma-3f2a9c1e");
  });

  it("puts the server's reason under the field it is about", async () => {
    api.updateProfile.mockRejectedValueOnce(new Error("Enter your LinkedIn address, for example https://www.linkedin.com/in/your-name."));
    render(<ProfileForm me={me()} hasPublicPage={false} />);
    await userEvent.type(screen.getByLabelText("LinkedIn"), "example.com/me");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/LinkedIn address/);
    expect(screen.getByLabelText("LinkedIn").closest("div")).toContainElement(alert);
  });

  it("tells someone who is not verified yet that readers see the links after verification", () => {
    render(<ProfileForm me={me({ status: "PENDING" })} hasPublicPage={false} />);
    expect(screen.getByText(/once the NexEagle team has verified your profile/)).toBeInTheDocument();
    expect(within(screen.getByLabelText("How readers see you")).queryByText("Verified by NexEagle")).toBeNull();
  });
});
