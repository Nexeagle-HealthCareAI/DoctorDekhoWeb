import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import FollowWriter from "./FollowWriter";

const reply = (status: number, body: unknown) => vi.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body });
afterEach(() => vi.unstubAllGlobals());

const open = async () => {
  render(<FollowWriter writerId="3f2a9c1e-0000-4000-8000-000000000001" name="Asha Verma" />);
  await userEvent.click(screen.getByRole("button", { name: "Follow" }));
};

describe("FollowWriter", () => {
  it("asks for an email, sends it with the writer's id and tells the reader to check their inbox", async () => {
    const fetchMock = reply(200, { message: "Check your inbox: we have sent a link to confirm." });
    vi.stubGlobal("fetch", fetchMock);
    await open();
    await userEvent.type(screen.getByLabelText("Get Asha Verma's new articles by email"), " reader@example.org ");
    await userEvent.click(screen.getByRole("button", { name: "Follow" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Check your inbox"));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ writerId: "3f2a9c1e-0000-4000-8000-000000000001", email: "reader@example.org" });
  });

  it("refuses a bad address without calling the server, and shows the server's reason when it refuses", async () => {
    const fetchMock = reply(429, {});
    vi.stubGlobal("fetch", fetchMock);
    await open();
    await userEvent.type(screen.getByLabelText(/new articles by email/), "not-an-address");
    await userEvent.click(screen.getByRole("button", { name: "Follow" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid email address.");
    expect(fetchMock).not.toHaveBeenCalled();

    await userEvent.clear(screen.getByLabelText(/new articles by email/));
    await userEvent.type(screen.getByLabelText(/new articles by email/), "reader@example.org");
    await userEvent.click(screen.getByRole("button", { name: "Follow" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Too many tries"));
  });
});
