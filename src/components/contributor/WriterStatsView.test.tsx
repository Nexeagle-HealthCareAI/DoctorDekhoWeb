import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import WriterStatsView, { changeText } from "./WriterStatsView";
import type { WriterStats } from "@/lib/contributor/types";

const day = (i: number, views: number) => ({ date: new Date(Date.UTC(2026, 11, 1 + i)).toISOString(), views, likes: 0 });
const stats: WriterStats = {
  days: 7, totalViews: 1400, totalLikes: 41, periodViews: 150, periodLikes: 6, previousViews: 120,
  daily: [day(0, 10), day(1, 0), day(2, 40), day(3, 20), day(4, 30), day(5, 25), day(6, 25)],
  articles: [
    { slug: "a", type: "MEDICAL", title: "Older favourite", publishedAt: null, myRole: "AUTHOR", views: 1200, likes: 30, periodViews: 20, periodLikes: 1 },
    { slug: "b", type: "SECTOR_UPDATE", title: "Fresh piece", publishedAt: null, myRole: "COAUTHOR", views: 200, likes: 11, periodViews: 130, periodLikes: 5 },
  ],
};

describe("WriterStatsView", () => {
  it("shows the period totals with the change, and lists the article read most in the period first", () => {
    render(<WriterStatsView stats={stats} onDays={() => undefined} />);
    expect(screen.getByText("+25% on the 7 days before")).toBeInTheDocument();
    const rows = within(screen.getByRole("region", { name: "Your articles" })).getAllByRole("row").slice(1);
    expect(within(rows[0]).getByRole("link", { name: "Fresh piece" })).toHaveAttribute("href", "/insights/b");
    expect(within(rows[0]).getByText("You are a co-author")).toBeInTheDocument();
    expect(within(rows[1]).getByRole("link", { name: "Older favourite" })).toHaveAttribute("href", "/health/conditions/a");
    expect(screen.getByText(/busiest day had 40/)).toBeInTheDocument();
  });

  it("asks for another period", async () => {
    const onDays = vi.fn();
    render(<WriterStatsView stats={stats} onDays={onDays} />);
    expect(screen.getByRole("button", { name: "7 days" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "90 days" }));
    expect(onDays).toHaveBeenCalledWith(90);
  });

  it("says so when nothing is live yet", () => {
    render(<WriterStatsView stats={{ ...stats, articles: [], periodViews: 0, totalViews: 0 }} onDays={() => undefined} />);
    expect(screen.getByText("Nothing to show yet")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Day by day" })).not.toBeInTheDocument();
  });

  it("makes no comparison when there was no earlier readership", () => {
    expect(changeText(50, 0, 30)).toBeNull();
    expect(changeText(60, 80, 30)).toEqual({ text: "−25% on the 30 days before", up: false });
  });
});
