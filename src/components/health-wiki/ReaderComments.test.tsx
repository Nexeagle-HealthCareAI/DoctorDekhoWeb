import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ReaderComments from "./ReaderComments";

const existing = { id: "c1", name: "Sunita", body: "Thank you.", createdAt: "2026-12-01T10:00:00Z", held: false, replies: [{ id: "r1", name: "Dr. Meera Nair", role: "REVIEWER", body: "You are welcome.", createdAt: "2026-12-02T10:00:00Z" }] };
const answer = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body });
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

function stub(list: unknown, post: ReturnType<typeof answer> = answer(200, {})) {
  const f = vi.fn(async (_url: string, init?: RequestInit) => (init?.method === "POST" ? post : answer(200, list)));
  vi.stubGlobal("fetch", f);
  return f;
}

describe("ReaderComments", () => {
  it("shows the comments with a reply marked for who wrote it, and the medical note", async () => {
    stub({ open: true, comments: [existing] });
    render(<ReaderComments slug="bp" medical />);
    expect(await screen.findByRole("heading", { name: "Comments (1)" })).toBeInTheDocument();
    expect(screen.getByText("Reviewing doctor")).toBeInTheDocument();
    expect(screen.getByText(/not medical advice/)).toBeInTheDocument();
    expect(screen.getByText(/cannot edit or remove it later/)).toBeInTheDocument();
  });

  it("posts a comment, shows it at once and remembers the name", async () => {
    const f = stub({ open: true, comments: [] }, answer(200, { message: "Your comment is posted.", comment: { id: "n1", name: "Ravi", body: "Very clear.", createdAt: "2026-12-31T10:00:00Z", held: false, replies: [] } }));
    render(<ReaderComments slug="bp" medical={false} />);
    await userEvent.type(await screen.findByLabelText("Your name"), "Ravi");
    await userEvent.type(screen.getByLabelText("Your comment"), "Very clear.");
    await userEvent.click(screen.getByRole("button", { name: "Post comment" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Your comment is posted."));
    expect(screen.getByText("Very clear.")).toBeInTheDocument();
    expect(JSON.parse(String(f.mock.calls[1][1]?.body))).toEqual({ name: "Ravi", body: "Very clear." });
    expect(localStorage.getItem("hw-comment-name")).toBe("Ravi");
  });

  it("refuses a web address before sending, and does not list a comment that was held", async () => {
    const f = stub({ open: true, comments: [] }, answer(200, { message: "Thank you. Your comment will show once it has been checked.", comment: { id: "n2", name: "Ravi", body: "x", createdAt: "2026-12-31T10:00:00Z", held: true, replies: [] } }));
    render(<ReaderComments slug="bp" medical={false} />);
    await userEvent.type(await screen.findByLabelText("Your name"), "Ravi");
    await userEvent.type(screen.getByLabelText("Your comment"), "see www.pills.example");
    await userEvent.click(screen.getByRole("button", { name: "Post comment" }));
    expect(screen.getByRole("alert")).toHaveTextContent("cannot contain web addresses");
    expect(f).toHaveBeenCalledTimes(1);

    await userEvent.clear(screen.getByLabelText("Your comment"));
    await userEvent.type(screen.getByLabelText("Your comment"), "A strong word.");
    await userEvent.click(screen.getByRole("button", { name: "Post comment" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("once it has been checked"));
    expect(screen.getByText("No comments yet. Be the first.")).toBeInTheDocument();
  });

  it("reports a comment", async () => {
    const f = stub({ open: true, comments: [existing] }, answer(200, { message: "ok" }));
    render(<ReaderComments slug="bp" medical={false} />);
    await userEvent.click(await screen.findByRole("button", { name: /Report/ }));
    await waitFor(() => expect(screen.getByText("Reported. Thank you.")).toBeInTheDocument());
    expect(f.mock.calls[1][0]).toBe("/api/public/health-articles/bp/comments/c1/report");
  });

  it("keeps what was written when comments are closed, without a form; and shows nothing when closed and empty", async () => {
    stub({ open: false, comments: [existing] });
    const { unmount } = render(<ReaderComments slug="bp" medical={false} />);
    expect(await screen.findByText("Comments are closed on this article.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Post comment" })).not.toBeInTheDocument();
    expect(within(screen.getByRole("region")).getByText("Thank you.")).toBeInTheDocument();
    unmount();

    const f = stub({ open: false, comments: [] });
    const { container } = render(<ReaderComments slug="bp" medical={false} />);
    await waitFor(() => expect(f).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
