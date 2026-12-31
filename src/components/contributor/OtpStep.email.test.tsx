import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({ sendOtp: vi.fn(), verifyOtp: vi.fn(), sendEmailOtp: vi.fn(), verifyEmailOtp: vi.fn() }));
vi.mock("@/lib/contributor/client", () => ({ contributorApi: api }));

import OtpStep from "./OtpStep";

describe("OtpStep: sign in by email", () => {
  beforeEach(() => {
    Object.values(api).forEach((f) => f.mockReset());
    api.sendEmailOtp.mockResolvedValue({ sent: true });
    api.verifyEmailOtp.mockResolvedValue({ signedIn: true, needsRegistration: true });
  });

  it("sends the code to the email, lower-cased, and never asks for a mobile number", async () => {
    const onVerified = vi.fn();
    render(<OtpStep role="WRITER" onVerified={onVerified} />);
    await userEvent.click(screen.getByRole("button", { name: "Email" }));
    expect(screen.queryByLabelText("WhatsApp number")).toBeNull();

    const send = screen.getByRole("button", { name: /Send code by email/ });
    await userEvent.type(screen.getByLabelText("Email address"), "not-an-email");
    expect(send).toBeDisabled();
    await userEvent.clear(screen.getByLabelText("Email address"));
    await userEvent.type(screen.getByLabelText("Email address"), " Neha@Example.org ");
    await userEvent.click(send);

    await waitFor(() => expect(api.sendEmailOtp).toHaveBeenCalledWith("neha@example.org"));
    expect(api.sendOtp).not.toHaveBeenCalled();
    expect(await screen.findByText("neha@example.org")).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("6-digit code"), "123456");
    await waitFor(() => expect(api.verifyEmailOtp).toHaveBeenCalledWith("neha@example.org", "123456", "WRITER"));
    expect(onVerified).toHaveBeenCalledWith(true);
  });

  it("does not offer email to someone who came from an invitation link", () => {
    render(<OtpStep inviteToken="abc" onVerified={() => undefined} />);
    expect(screen.queryByRole("button", { name: "Email" })).toBeNull();
    expect(screen.getByLabelText("WhatsApp number")).toBeInTheDocument();
  });
});
