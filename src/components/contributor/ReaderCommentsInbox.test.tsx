import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({ readerCommentAction: vi.fn() }));
vi.mock("@/lib/contributor/client", () => ({ contributorApi: api }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import ReaderCommentsInbox from "./ReaderCommentsInbox";
import type { ReaderComment } from "@/lib/health-wiki/readerComments";

const c = (over: Partial<ReaderComment>): ReaderComment => ({ id: "x", name: "Ravi", body: "Fine.", createdAt: "2026-12-30T10:00:00Z", held: false, replies: [], articleSlug: "bp", articleTitle: "Blood pressure", articleType: "MEDICAL", newReports: 0, ...over });
const held = c({ id: "h", name: "Angry", body: "A strong word.", held: true });
const reported = c({ id: "r", name: "Arif", body: "Is this right?", newReports: 2 });
const plain = c({ id: "p" });

describe("ReaderCommentsInbox", () => {
  beforeEach(() => api.readerCommentAction.mockReset());

  it("puts held and reported comments first, and offers no way to remove one", () => {
    render(<ReaderCommentsInbox comments={[held, reported, plain]} onChange={() => undefined} />);
    const waiting = screen.getByRole("region", { name: "Needs you (2)" });
    expect(within(waiting).getByText("Held: not shown to readers yet")).toBeInTheDocument();
    expect(within(waiting).getByText("Reported by 2 readers")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Other comments" })).getByText("Fine.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /remove|delete|hide/i })).not.toBeInTheDocument();
  });

  it("allows a held comment, and replies to a visible one", async () => {
    const onChange = vi.fn();
    api.readerCommentAction.mockResolvedValue({ ...held, held: false });
    render(<ReaderCommentsInbox comments={[held, plain]} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Allow this comment" }));
    await waitFor(() => expect(api.readerCommentAction).toHaveBeenCalledWith("h", "allow", undefined));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ id: "h", held: false }));

    await userEvent.click(screen.getByRole("button", { name: "Reply" }));
    await userEvent.type(screen.getByLabelText(/Your reply/), "Thank you for reading.");
    await userEvent.click(screen.getByRole("button", { name: "Post reply" }));
    await waitFor(() => expect(api.readerCommentAction).toHaveBeenCalledWith("p", "reply", "Thank you for reading."));
  });

  it("shows a comment the team took down, with the reason and nothing to do", () => {
    render(<ReaderCommentsInbox comments={[c({ id: "d", takenDown: true, takenDownReason: "Names a patient", newReports: 3 })]} onChange={() => undefined} />);
    expect(screen.getByText("Taken down by the NexEagle team")).toBeInTheDocument();
    expect(screen.getByText(/Reason: Names a patient/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: /Needs you/ })).not.toBeInTheDocument();
  });

  it("marks reports as looked at", async () => {
    api.readerCommentAction.mockResolvedValue({ ...reported, newReports: 0 });
    render(<ReaderCommentsInbox comments={[reported]} onChange={() => undefined} />);
    await userEvent.click(screen.getByRole("button", { name: "I have looked at it" }));
    await waitFor(() => expect(api.readerCommentAction).toHaveBeenCalledWith("r", "seen", undefined));
  });
});
