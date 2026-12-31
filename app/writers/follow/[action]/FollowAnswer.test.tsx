import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

let query = "t=abc";
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(query) }));
import FollowAnswer from "./FollowAnswer";

afterEach(() => { vi.unstubAllGlobals(); query = "t=abc"; });

describe("FollowAnswer", () => {
  it("does nothing until the button is pressed, then confirms with the token from the link", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ message: "ok", writerName: "Asha Verma" }) });
    vi.stubGlobal("fetch", fetchMock);
    render(<FollowAnswer action="confirm" />);
    expect(fetchMock).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Yes, email me new articles" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "You are following Asha Verma" })).toBeInTheDocument());
    expect(fetchMock.mock.calls[0][0]).toBe("/api/public/health-wiki/follow/confirm");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ token: "abc" });
  });

  it("stops the emails, and shows why when the link is refused", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 400, json: async () => ({ message: "This link is not valid." }) }));
    render(<FollowAnswer action="stop" />);
    await userEvent.click(screen.getByRole("button", { name: "Stop the emails" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("This link is not valid."));
  });

  it("offers no button when the link has no token", () => {
    query = "";
    render(<FollowAnswer action="stop" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText(/link is not complete/)).toBeInTheDocument();
  });
});
