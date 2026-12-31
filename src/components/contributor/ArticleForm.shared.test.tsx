import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("./ArticleComments", () => ({ default: () => null }));
vi.mock("./CoAuthorsPanel", () => ({ default: ({ disabled }: { disabled?: boolean }) => <div data-testid="coauthors" data-disabled={String(!!disabled)} /> }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const api = vi.hoisted(() => ({ createArticle: vi.fn(), updateArticle: vi.fn(), submitArticle: vi.fn(), uploadImage: vi.fn() }));
const Err = vi.hoisted(() => class ApiError extends Error { constructor(public status: number, message: string) { super(message); } });
vi.mock("@/lib/contributor/client", () => ({ contributorApi: api, ApiError: Err }));

import ArticleForm, { AUTOSAVE_AFTER_MS } from "./ArticleForm";
import type { ContributorMe, MyArticle } from "@/lib/contributor/types";

const me: ContributorMe = {
  id: "c1", role: "WRITER", fullName: "Rohan Mehta", mobileMasked: "+91 98••• ••127", status: "VERIFIED",
  speciality: null, qualification: null, roleTitle: "Product manager", organisation: "HealthTech India", registrationNumber: null, registrationCouncil: null, rejectReason: null,
};
const article = (over: Partial<MyArticle> = {}): MyArticle => ({
  slug: "queue-first", type: "SECTOR_UPDATE", title: "Start with the queue", description: "", content: "Some text here.", coverImageUrl: null, coverImageAlt: null,
  relatedConditionSlug: null, disclosure: null, references: null, status: "DRAFT", myRole: "AUTHOR", authorName: "Asha Rao", reviewerName: null,
  returnedComment: null, waitingDays: null, awaitingVerification: false, views: null, likes: null, publishedAt: null, updatedAt: "2026-12-01T00:00:00Z", ...over,
});

beforeEach(() => { vi.clearAllMocks(); vi.useFakeTimers({ shouldAdvanceTime: true }); });
afterEach(() => vi.useRealTimers());
const user = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

describe("ArticleForm: a draft shared with co-authors", () => {
  it("sends the version it holds with each save, and the next one after", async () => {
    api.updateArticle.mockImplementation(async (slug: string, p: object) => ({ ...article(), ...p, slug, updatedAt: "2026-12-01T00:05:00Z" }));
    const u = user();
    render(<ArticleForm me={me} existing={article()} />);
    await u.type(screen.getByLabelText("Title"), " now");
    await u.tab();
    await wait(AUTOSAVE_AFTER_MS + 200);
    expect(api.updateArticle).toHaveBeenLastCalledWith("queue-first", expect.objectContaining({ ifUpdatedAt: "2026-12-01T00:00:00Z" }));

    await u.type(screen.getByLabelText("Title"), "!");
    await u.tab();
    await wait(AUTOSAVE_AFTER_MS + 200);
    expect(api.updateArticle).toHaveBeenLastCalledWith("queue-first", expect.objectContaining({ ifUpdatedAt: "2026-12-01T00:05:00Z" }));
  });

  it("stops saving and says so when someone else has changed the article", async () => {
    api.updateArticle.mockRejectedValue(new Err(409, "This article was changed somewhere else since you opened it. Reload the page to see the latest version."));
    const u = user();
    render(<ArticleForm me={me} existing={article()} />);
    await u.type(screen.getByLabelText("Title"), " now");
    await u.tab();
    await wait(AUTOSAVE_AFTER_MS + 200);
    expect(await screen.findByText(/changed somewhere else/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save draft" })).toBeDisabled();

    await u.type(screen.getByLabelText("Title"), " again");
    await u.tab();
    await wait(AUTOSAVE_AFTER_MS * 2);
    expect(api.updateArticle).toHaveBeenCalledTimes(1);
  });

  it("lets a co-author edit but not submit, change the type, or manage co-authors", () => {
    render(<ArticleForm me={me} existing={article({ myRole: "COAUTHOR", canChangeSlug: false })} />);
    expect(screen.getByText(/You are a co-author of this draft by Asha Rao/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Submit for review" })).toBeNull();
    expect(screen.getByRole("button", { name: "Save draft" })).toBeEnabled();
    expect(screen.getByLabelText("Title")).toBeEnabled();
    expect(screen.getByTestId("coauthors")).toHaveAttribute("data-disabled", "true");
    expect(screen.queryByRole("button", { name: "Change the address" })).toBeNull();
  });
});
