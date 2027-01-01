import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

let locale = "en";
vi.mock("@/lib/i18n/I18nContext", () => ({ useTranslation: () => ({ locale }) }));
import { ArticleLanguages, InLanguage } from "./ArticleLanguage";

const page = (hindi: boolean) => (
  <ArticleLanguages hindi={hindi}>
    <InLanguage lang="en"><p>English text</p></InLanguage>
    {hindi && <InLanguage lang="hi"><p>हिन्दी पाठ</p></InLanguage>}
  </ArticleLanguages>
);
afterEach(() => { localStorage.clear(); locale = "en"; });

describe("ArticleLanguages", () => {
  it("shows English first, switches to Hindi and remembers the choice", async () => {
    render(page(true));
    expect(screen.getByText("English text")).toBeVisible();
    expect(screen.getByText("हिन्दी पाठ")).not.toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "हिन्दी" }));
    expect(screen.getByText("हिन्दी पाठ")).toBeVisible();
    expect(screen.getByText("English text")).not.toBeVisible();
    expect(screen.getByRole("button", { name: "हिन्दी" })).toHaveAttribute("aria-pressed", "true");
    expect(localStorage.getItem("hw-article-lang")).toBe("hi");
  });

  it("opens in Hindi for someone who uses the site in Hindi, or who chose Hindi before", async () => {
    locale = "hi";
    const first = render(page(true));
    await waitFor(() => expect(screen.getByText("हिन्दी पाठ")).toBeVisible());
    first.unmount();
    locale = "en";
    localStorage.setItem("hw-article-lang", "hi");
    render(page(true));
    await waitFor(() => expect(screen.getByText("हिन्दी पाठ")).toBeVisible());
  });

  it("shows no switch for an article with no Hindi version", () => {
    render(page(false));
    expect(screen.queryByRole("group", { name: "Language of this article" })).not.toBeInTheDocument();
    expect(screen.getByText("English text")).toBeVisible();
  });
});
