import { getPublishedArticles } from "@/lib/health-wiki/server";
import { INSIGHTS_FEED_PATH, buildFeed, feedResponse } from "@/lib/health-wiki/feed";
import { INSIGHTS_PATH } from "@/lib/health-wiki/seo";

export const revalidate = 300;

/** RSS feed of the newest writing on the health sector. */
export async function GET() {
  const articles = (await getPublishedArticles()).filter((a) => a.type === "SECTOR_UPDATE");
  return feedResponse(buildFeed(articles, {
    title: "Doctor Dekho Insights", pagePath: INSIGHTS_PATH, feedPath: INSIGHTS_FEED_PATH,
    description: "Health technology, hospital operations, research and policy, from the people who build and run healthcare.",
  }));
}
