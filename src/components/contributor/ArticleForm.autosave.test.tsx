import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const push = vi.hoisted(() => vi.fn());
// The co-authors box loads its own list; it has its own tests.
vi.mock("./ArticleComments", () => ({ default: () => null }));
vi.mock("./CoAuthorsPanel", () => ({ default: () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: vi.fn() }) }));
vi.mock("next/dynamic", () => ({ default: () => () => null }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
const api = vi.hoisted(() => ({ createArticle: vi.fn(), updateArticle: vi.fn(), submitArticle: vi.fn(), uploadImage: vi.fn() }));
vi.mock("@/lib/contributor/client", () => ({ contributorApi: api, ApiError: class extends Error {} }));

import ArticleForm, { AUTOSAVE_AFTER_MS } from "./ArticleForm";
import type { ContributorMe, MyArticle } from "@/lib/contributor/types";

const me = (over: Partial<ContributorMe> = {}): ContributorMe => ({
  id: "c1", role: "WRITER", fullName: "Rohan Mehta", mobileMasked: "+91 98••• ••127", status: "VERIFIED",
  speciality: null, qualification: null, roleTitle: "Product manager", organisation: "HealthTech India", registrationNumber: null, registrationCouncil: null, rejectReason: null, ...over,
});
const article = (over: Partial<MyArticle> = {}): MyArticle => ({
  slug: "queue-first", type: "SECTOR_UPDATE", title: "Start with the queue", description: "", content: "Some text here.", coverImageUrl: null, coverImageAlt: null,
  relatedConditionSlug: null, disclosure: null, references: null, status: "DRAFT", myRole: "AUTHOR", authorName: "Rohan Mehta", reviewerName: null,
  returnedComment: null, waitingDays: null, awaitingVerification: false, views: null, likes: null, publishedAt: null, updatedAt: "2026-12-01T00:00:00Z", ...over,
});

let replaceState: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  replaceState = vi.spyOn(window.history, "replaceState").mockImplementation(() => undefined);
  api.createArticle.mockImplementation(async (p: object) => ({ ...article(), ...p, slug: "start-with-the-queue" }));
  api.updateArticle.mockImplementation(async (slug: string, p: object) => ({ ...article(), ...p, slug }));
  api.submitArticle.mockImplementation(async (slug: string) => ({ ...article(), slug, status: "IN_REVIEW" }));
});
afterEach(() => { vi.useRealTimers(); replaceState.mockRestore(); });

const user = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

describe("ArticleForm: the draft is saved for the writer", () => {
  it("saves a new article by itself once the title is finished, keeps the writer in the editor, and gives the page the draft's address", async () => {
    const u = user();
    render(<ArticleForm me={me()} />);
    await u.type(screen.getByLabelText("Title"), "Start with the queue");
    await wait(AUTOSAVE_AFTER_MS + 500);
    // Still in the title box: the address is made from the title, so nothing is saved from a half-typed one.
    expect(api.createArticle).not.toHaveBeenCalled();
    await u.tab();
    await wait(AUTOSAVE_AFTER_MS + 100);
    await waitFor(() => expect(api.createArticle).toHaveBeenCalledTimes(1));
    expect(api.createArticle.mock.calls[0][0]).toMatchObject({ type: "SECTOR_UPDATE", title: "Start with the queue" });
    expect(replaceState).toHaveBeenCalledWith(null, "", "/contribute/write/start-with-the-queue");
    expect(await screen.findByText(/^Saved/)).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();

    // A later change updates the same draft; it is not created again.
    await u.type(screen.getByLabelText(/Short description/), "Why the token queue comes first");
    await wait(AUTOSAVE_AFTER_MS + 100);
    await waitFor(() => expect(api.updateArticle).toHaveBeenCalledWith("start-with-the-queue", expect.objectContaining({ description: "Why the token queue comes first" })));
    expect(api.createArticle).toHaveBeenCalledTimes(1);
  });

  it("does not save anything just because an article was opened", async () => {
    render(<ArticleForm me={me()} existing={article()} />);
    await wait(AUTOSAVE_AFTER_MS * 2);
    expect(api.updateArticle).not.toHaveBeenCalled();
    expect(screen.getByText("All changes saved")).toBeInTheDocument();
  });

  it("says so when a save fails, and does not lose what was typed", async () => {
    api.updateArticle.mockRejectedValueOnce(new Error("offline"));
    const u = user();
    render(<ArticleForm me={me()} existing={article()} />);
    await u.type(screen.getByLabelText("Title"), " first");
    await wait(AUTOSAVE_AFTER_MS + 100);
    expect(await screen.findByText(/Not saved/)).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveValue("Start with the queue first");
  });

  it("Save draft saves and stays on the page", async () => {
    const u = user();
    render(<ArticleForm me={me()} existing={article()} />);
    await u.type(screen.getByLabelText("Title"), "!");
    await u.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(api.updateArticle).toHaveBeenCalledWith("queue-first", expect.objectContaining({ title: "Start with the queue!" })));
    expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/^Draft saved/));
    expect(push).not.toHaveBeenCalled();
  });
});

describe("ArticleForm: preview and checks", () => {
  it("shows the article as readers will see it, with the writer's name, and switches back", async () => {
    const u = user();
    render(<ArticleForm me={me()} existing={article()} />);
    await u.click(screen.getByRole("button", { name: "Preview" }));
    expect(screen.getByText("This is how readers will see it.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Start with the queue" })).toBeInTheDocument();
    expect(screen.getByText("Rohan Mehta")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Phone" })).toHaveAttribute("aria-pressed", "false");
    await u.click(screen.getByRole("button", { name: "Write" }));
    expect(screen.queryByText("This is how readers will see it.")).toBeNull();
  });

  it("counts the words and the reading time", () => {
    render(<ArticleForm me={me()} existing={article({ content: Array(400).fill("word").join(" ") })} />);
    expect(screen.getByLabelText("Length")).toHaveTextContent("400 words");
    expect(screen.getByLabelText("Length")).toHaveTextContent("2 minute read");
  });

  it("will not send a sector update until the disclosure question is answered", async () => {
    const u = user();
    render(<ArticleForm me={me()} existing={article()} />);
    await u.click(screen.getByRole("button", { name: "Submit for review" }));
    expect(screen.getByText("Choose one: nothing to disclose, or explain.")).toBeInTheDocument();
    expect(screen.queryByText("Send this article for review?")).toBeNull();

    await u.click(screen.getByRole("button", { name: "Yes, I will explain" }));
    await u.click(screen.getByRole("button", { name: "Submit for review" }));
    expect(screen.getByText(/Write what you are disclosing/)).toBeInTheDocument();

    await u.type(screen.getByLabelText("Disclosure"), "I work for the company that makes this product.");
    await u.click(screen.getByRole("button", { name: "Submit for review" }));
    expect(screen.getByText("Send this article for review?")).toBeInTheDocument();
    await u.click(screen.getByRole("checkbox"));
    await u.click(screen.getByRole("button", { name: "Send for review" }));
    await waitFor(() => expect(api.submitArticle).toHaveBeenCalledWith("queue-first", true));
    expect(api.updateArticle).toHaveBeenCalledWith("queue-first", expect.objectContaining({ disclosure: "I work for the company that makes this product." }));
    expect(push).toHaveBeenCalledWith("/contribute");
  });

  it("does not ask a doctor writing a medical guide to answer it", async () => {
    const u = user();
    render(<ArticleForm me={me({ role: "INDEPENDENT_DOCTOR", status: "PENDING" })} existing={article({ type: "MEDICAL" })} />);
    await u.click(screen.getByRole("button", { name: "Submit for review" }));
    expect(screen.getByText("Send this article for review?")).toBeInTheDocument();
  });
});
