import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ReviewsSection from "./ReviewsSection";
import { I18nProvider } from "@/lib/i18n/I18nContext";
import type { ReviewsResult } from "@/lib/api/hooks";

const render = (initialReviews?: ReviewsResult) =>
  renderToString(
    <I18nProvider>
      <QueryClientProvider client={new QueryClient()}>
        <ReviewsSection doctorId="d1" doctorName="Dr A" initialReviews={initialReviews} />
      </QueryClientProvider>
    </I18nProvider>
  );

const review = (id: string) => ({ id, rating: 5, comment: `Good ${id}`, authorName: "Patient", createdAt: "2026-12-01T00:00:00Z", helpfulCount: 0 });

describe("ReviewsSection on the server", () => {
  it("shows the reviews the server fetched, so the page HTML matches its rating markup", () => {
    const html = render({ reviews: [review("r1"), review("r2")] as never, averageRating: 5, reviewCount: 2, notConfigured: false });
    expect(html.replace(/<!-- -->/g, "")).toContain("(2)");
    expect(html).toContain("Good r1");
    expect(html).not.toContain("No reviews yet");
  });

  it("still says there are none when there are none", () => {
    const html = render({ reviews: [], averageRating: 0, reviewCount: 0, notConfigured: false });
    expect(html.replace(/<!-- -->/g, "")).toContain("(0)");
  });
});
