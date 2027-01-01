import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({ draftHindi: vi.fn(), saveHindi: vi.fn(), submitHindi: vi.fn(), reviewHindi: vi.fn() }));
vi.mock("@/lib/contributor/client", () => ({ contributorApi: api }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
// The rich editor is tested on its own; here a plain box stands in for it.
vi.mock("./RichTextEditor", () => ({
  default: ({ initialMarkdown, onChange }: { initialMarkdown: string; onChange: (s: string) => void }) => (
    <textarea aria-label="Article in Hindi" defaultValue={initialMarkdown} onChange={(e) => onChange(e.target.value)} />
  ),
}));
vi.mock("@/components/health-wiki/ArticleBody", () => ({ default: ({ markdown }: { markdown: string }) => <div>{markdown}</div> }));

import HindiVersionEditor from "./HindiVersionEditor";
import type { HindiVersion } from "@/lib/contributor/types";

const base: HindiVersion = {
  slug: "bp", articleType: "MEDICAL", english: { title: "Blood pressure", description: "About it.", content: "English text." }, hindi: null,
  status: "NONE", live: false, outOfDate: false, machineDrafted: false, reviewerNote: null, updatedAt: null,
  canEdit: true, publishesDirectly: false, canSubmit: false, canReview: false, reviewerName: "Dr. Meera Nair",
};
const drafted: HindiVersion = { ...base, hindi: { title: "ब्लड प्रेशर", description: null, content: "हिन्दी पाठ।" }, status: "DRAFT", machineDrafted: true, canSubmit: true };

describe("HindiVersionEditor", () => {
  beforeEach(() => Object.values(api).forEach((f) => f.mockReset()));

  it("makes an automatic draft and warns that a person must check it", async () => {
    api.draftHindi.mockResolvedValue(drafted);
    render(<HindiVersionEditor initial={base} />);
    expect(screen.getByText("English text.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Make a Hindi draft" }));
    await waitFor(() => expect(api.draftHindi).toHaveBeenCalledWith("bp", false));
    expect(await screen.findByDisplayValue("ब्लड प्रेशर")).toBeInTheDocument();
    expect(screen.getByText(/started as an automatic translation/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send to the reviewing doctor" })).toBeInTheDocument();
  });

  it("asks before a new draft replaces text that is there", async () => {
    api.draftHindi.mockResolvedValue(drafted);
    render(<HindiVersionEditor initial={drafted} />);
    await userEvent.click(screen.getByRole("button", { name: "Make a new draft" }));
    expect(api.draftHindi).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Replace it" }));
    await waitFor(() => expect(api.draftHindi).toHaveBeenCalledWith("bp", true));
  });

  it("saves what was changed before sending it to the reviewing doctor", async () => {
    api.saveHindi.mockResolvedValue(drafted);
    api.submitHindi.mockResolvedValue({ ...drafted, status: "IN_REVIEW", canEdit: false, canSubmit: false });
    render(<HindiVersionEditor initial={drafted} />);
    await userEvent.type(screen.getByLabelText("Title in Hindi"), " जाँच");
    await userEvent.click(screen.getByRole("button", { name: "Send to the reviewing doctor" }));
    await waitFor(() => expect(api.submitHindi).toHaveBeenCalledWith("bp"));
    expect(api.saveHindi).toHaveBeenCalledWith("bp", { title: "ब्लड प्रेशर जाँच", description: null, content: "हिन्दी पाठ।" });
    expect(await screen.findByText(/is with Dr. Meera Nair/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Title in Hindi")).not.toBeInTheDocument();
  });

  it("publishes straight away when the author's own check is enough", async () => {
    api.submitHindi.mockResolvedValue({ ...drafted, status: "PUBLISHED", live: true, canSubmit: false, publishesDirectly: true });
    render(<HindiVersionEditor initial={{ ...drafted, publishesDirectly: true, machineDrafted: false }} />);
    await userEvent.click(screen.getByRole("button", { name: "Publish Hindi version" }));
    await waitFor(() => expect(api.submitHindi).toHaveBeenCalledWith("bp"));
    expect(await screen.findByText("Live")).toBeInTheDocument();
  });

  it("lets the reviewing doctor approve, or send back with a note, without editing", async () => {
    const waiting: HindiVersion = { ...drafted, status: "IN_REVIEW", canEdit: false, canSubmit: false, canReview: true };
    api.reviewHindi.mockResolvedValue({ ...waiting, status: "DRAFT", canReview: false, reviewerNote: "Dose is wrong" });
    render(<HindiVersionEditor initial={waiting} />);
    expect(screen.queryByLabelText("Title in Hindi")).not.toBeInTheDocument();
    expect(screen.getByText("हिन्दी पाठ।")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Send back" }));
    expect(api.reviewHindi).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText(/What needs to change/), "Dose is wrong");
    await userEvent.click(screen.getByRole("button", { name: "Send back" }));
    await waitFor(() => expect(api.reviewHindi).toHaveBeenCalledWith("bp", false, "Dose is wrong"));
  });

  it("says when the live version is out of date", () => {
    render(<HindiVersionEditor initial={{ ...drafted, status: "PUBLISHED", live: true, outOfDate: true, machineDrafted: false }} />);
    expect(screen.getByText("Out of date")).toBeInTheDocument();
    expect(screen.getByText(/English article has changed/)).toBeInTheDocument();
  });
});
