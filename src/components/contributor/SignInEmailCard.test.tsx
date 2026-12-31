import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({ sendEmailOtp: vi.fn(), addSignInEmail: vi.fn() }));
vi.mock("@/lib/contributor/client", () => ({ contributorApi: api }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import SignInEmailCard from "./SignInEmailCard";
import type { ContributorMe } from "@/lib/contributor/types";

const me = { id: "c1", role: "INDEPENDENT_DOCTOR", fullName: "Dr. Meera Nair", mobileMasked: "+91 90••• ••911", status: "VERIFIED" } as ContributorMe;

describe("SignInEmailCard", () => {
  beforeEach(() => {
    api.sendEmailOtp.mockReset().mockResolvedValue({ sent: true });
    api.addSignInEmail.mockReset().mockResolvedValue({ ...me, loginEmailMasked: "me•••@example.org" });
  });

  it("adds an email after the code sent to it is typed in", async () => {
    render(<SignInEmailCard me={me} />);
    await userEvent.click(screen.getByRole("button", { name: "Add an email" }));
    await userEvent.type(screen.getByLabelText("Email address"), "Meera@Example.org");
    await userEvent.click(screen.getByRole("button", { name: "Send code" }));
    await waitFor(() => expect(api.sendEmailOtp).toHaveBeenCalledWith("meera@example.org"));

    await userEvent.type(await screen.findByLabelText(/Code sent to/), "123456");
    await userEvent.click(screen.getByRole("button", { name: "Confirm email" }));
    await waitFor(() => expect(api.addSignInEmail).toHaveBeenCalledWith("meera@example.org", "123456"));
    expect(await screen.findByText("me•••@example.org")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change email" })).toBeInTheDocument();
  });

  it("shows the reason when the code is refused, and stays on the code step", async () => {
    api.addSignInEmail.mockRejectedValue(new Error("That code is wrong or has expired. Request a new one."));
    render(<SignInEmailCard me={me} />);
    await userEvent.click(screen.getByRole("button", { name: "Add an email" }));
    await userEvent.type(screen.getByLabelText("Email address"), "not-an-email");
    await userEvent.click(screen.getByRole("button", { name: "Send code" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("valid email");
    expect(api.sendEmailOtp).not.toHaveBeenCalled();

    await userEvent.clear(screen.getByLabelText("Email address"));
    await userEvent.type(screen.getByLabelText("Email address"), "meera@example.org");
    await userEvent.click(screen.getByRole("button", { name: "Send code" }));
    await userEvent.type(await screen.findByLabelText(/Code sent to/), "999999");
    await userEvent.click(screen.getByRole("button", { name: "Confirm email" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("wrong or has expired");
    expect(screen.getByLabelText(/Code sent to/)).toBeInTheDocument();
  });
});
