import { getPublishedArticles } from "@/lib/health-wiki/server";
import { HEALTH_FEED_PATH, buildFeed, feedResponse } from "@/lib/health-wiki/feed";

export const revalidate = 300;

/** RSS feed of the newest medical guides. */
export async function GET() {
  const articles = (await getPublishedArticles()).filter((a) => a.type === "MEDICAL");
  return feedResponse(buildFeed(articles, {
    title: "Doctor Dekho Health Wiki", pagePath: "/health", feedPath: HEALTH_FEED_PATH,
    description: "Health guides on common conditions, tests and treatment, written or reviewed by verified doctors.",
  }));
}
