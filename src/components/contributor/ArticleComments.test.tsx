import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({ comments: vi.fn(), addComment: vi.fn(), resolveComment: vi.fn() }));
vi.mock("@/lib/contributor/client", () => ({ contributorApi: api }));

import ArticleComments, { selectedQuote } from "./ArticleComments";

const comment = (over = {}) => ({ commentId: "m1", quote: "blood pressure is high", body: "Give the normal range.", byName: "Dr. Imran Qureshi", byRole: "REVIEWER", mine: false, createdAt: "2026-12-31T00:00:00Z", resolved: false, ...over });

const select = (node: Node) => {
  const range = document.createRange();
  range.selectNodeContents(node);
  const sel = window.getSelection()!;
  sel.removeAllRanges();
  sel.addRange(range);
};

describe("ArticleComments", () => {
  beforeEach(() => {
    Object.values(api).forEach((f) => f.mockReset());
    api.comments.mockResolvedValue([comment()]);
    api.addComment.mockResolvedValue([comment(), comment({ commentId: "m2", quote: "Check your pressure at home", body: "How often?", mine: true, byRole: "AUTHOR" })]);
    api.resolveComment.mockResolvedValue([comment({ resolved: true })]);
    window.getSelection()?.removeAllRanges();
  });

  it("attaches a comment to the words selected in the article, and only there", async () => {
    render(<div><p data-comment-root>Check your   pressure{"\n"}at home</p><p>Outside the article</p><ArticleComments slug="bp" /></div>);
    expect(await screen.findByText("Give the normal range.")).toBeInTheDocument();
    expect(screen.getByText("Dr. Imran Qureshi · Reviewer")).toBeInTheDocument();

    select(screen.getByText("Outside the article"));
    expect(selectedQuote()).toBe("");
    select(screen.getByText(/Check your/));
    expect(selectedQuote()).toBe("Check your pressure at home");
    fireEvent.mouseUp(document);
    expect(await screen.findByText(/About: “Check your pressure at home”/)).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("Your comment"), "How often?");
    await userEvent.click(screen.getByRole("button", { name: "Add comment" }));
    await waitFor(() => expect(api.addComment).toHaveBeenCalledWith("bp", "How often?", "Check your pressure at home"));
    expect(await screen.findByText("You · Author")).toBeInTheDocument();
    expect(screen.getByLabelText("Your comment")).toHaveValue("");
  });

  it("marks a comment done and tucks it away", async () => {
    render(<ArticleComments slug="bp" />);
    await userEvent.click(await screen.findByRole("button", { name: /Mark done/ }));
    await waitFor(() => expect(api.resolveComment).toHaveBeenCalledWith("bp", "m1"));
    expect(await screen.findByRole("button", { name: "Show 1 done" })).toBeInTheDocument();
    expect(screen.queryByText("Give the normal range.")).toBeNull();
  });

  it("does not send an empty comment", async () => {
    render(<ArticleComments slug="bp" />);
    await screen.findByText("Give the normal range.");
    await userEvent.click(screen.getByRole("button", { name: "Add comment" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Write your comment first");
    expect(api.addComment).not.toHaveBeenCalled();
  });
});
