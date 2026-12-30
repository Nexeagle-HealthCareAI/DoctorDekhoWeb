// The topics an article can be filed under, and the search over published articles.
// Topics are a fixed list, so every topic page has a proper name and description and nobody can invent a topic to spam with.
// The API stores the slugs and checks only their shape; a slug that is not in this list is ignored here.
import type { ArticleType, HealthArticle } from "./types";

export interface Topic {
  slug: string;
  label: string;
  /** Which kind of article it is offered for first on the writing page. Any topic may be chosen for either kind. */
  group: "sector" | "health";
  /** One line for the topic page and search engines. */
  about: string;
}

export const MAX_TOPICS = 3;

export const TOPICS: Topic[] = [
  { slug: "digital-health", label: "Digital health", group: "sector", about: "Software, records and connected care: how technology is changing the way healthcare is delivered in India." },
  { slug: "ai-in-healthcare", label: "AI in healthcare", group: "sector", about: "Where artificial intelligence helps in clinics, hospitals and labs, what it cannot do yet, and how to use it safely." },
  { slug: "abdm", label: "ABDM and health records", group: "sector", about: "The Ayushman Bharat Digital Mission, ABHA, and what linked health records mean for hospitals, doctors and patients." },
  { slug: "hospital-operations", label: "Hospital operations", group: "sector", about: "Running a hospital or clinic well: queues, beds, billing, staffing and the systems behind them." },
  { slug: "health-policy", label: "Health policy", group: "sector", about: "Rules, schemes and regulation that shape healthcare in India, explained by people who work with them." },
  { slug: "health-insurance", label: "Health insurance", group: "sector", about: "Claims, cashless treatment, government schemes and how insurance works for hospitals and patients." },
  { slug: "medical-research", label: "Medical research", group: "sector", about: "New studies and what they mean in practice, written by researchers and clinicians." },
  { slug: "medical-devices", label: "Medical devices and diagnostics", group: "sector", about: "Devices, sensors, imaging and lab testing: what is new and what it changes for care." },
  { slug: "public-health", label: "Public health", group: "sector", about: "Health at the scale of towns, districts and the country: prevention, outbreaks and access to care." },
  { slug: "careers-in-healthcare", label: "Careers in healthcare", group: "sector", about: "Working in medicine, nursing, health technology and hospital management." },
  { slug: "heart-health", label: "Heart health", group: "health", about: "Blood pressure, cholesterol, heart attacks and looking after your heart." },
  { slug: "diabetes", label: "Diabetes", group: "health", about: "Blood sugar, medicines, food and everyday life with diabetes." },
  { slug: "womens-health", label: "Women's health", group: "health", about: "Periods, pregnancy, menopause and conditions that affect women." },
  { slug: "child-health", label: "Child health", group: "health", about: "Growth, vaccines, fevers and common illnesses in babies and children." },
  { slug: "mental-health", label: "Mental health", group: "health", about: "Stress, sleep, anxiety, depression and where to find help." },
  { slug: "bones-and-joints", label: "Bones and joints", group: "health", about: "Back pain, arthritis, injuries and staying mobile." },
  { slug: "cancer", label: "Cancer", group: "health", about: "Warning signs, screening, treatment and life during and after cancer." },
  { slug: "digestive-health", label: "Digestive health", group: "health", about: "Acidity, the liver, the gut and what you eat." },
  { slug: "kidney-and-urology", label: "Kidney and urology", group: "health", about: "Kidney stones, urine problems, prostate and kidney disease." },
  { slug: "nutrition-and-fitness", label: "Nutrition and fitness", group: "health", about: "Eating well, exercise and healthy weight." },
  { slug: "healthy-ageing", label: "Healthy ageing", group: "health", about: "Staying well in later life, and caring for older family members." },
  { slug: "first-aid-and-emergencies", label: "First aid and emergencies", group: "health", about: "What to do first, and when to go to an emergency room." },
];

const BY_SLUG = new Map(TOPICS.map((t) => [t.slug, t]));

export const TOPICS_PATH = "/topics";
export const topicBySlug = (slug: string): Topic | null => BY_SLUG.get(slug) ?? null;
export const topicPath = (slug: string) => `${TOPICS_PATH}/${slug}`;

/** The topics of this list among the given slugs, in the order given, without repeats, at most three. */
export function knownTopics(slugs: unknown): string[] {
  if (!Array.isArray(slugs)) return [];
  const out: string[] = [];
  for (const s of slugs) {
    if (typeof s === "string" && BY_SLUG.has(s) && !out.includes(s)) out.push(s);
    if (out.length === MAX_TOPICS) break;
  }
  return out;
}

/** The topics to offer for an article of this kind: its own group first, then the rest. */
export function topicsFor(type: ArticleType): Topic[] {
  const own = type === "SECTOR_UPDATE" ? "sector" : "health";
  return [...TOPICS.filter((t) => t.group === own), ...TOPICS.filter((t) => t.group !== own)];
}

export const articlesOfTopic = (articles: HealthArticle[], slug: string) => articles.filter((a) => a.topics?.includes(slug));

/** The topics that have at least one article, most articles first. */
export function topicsInUse(articles: HealthArticle[]): { topic: Topic; count: number }[] {
  return TOPICS.map((topic) => ({ topic, count: articlesOfTopic(articles, topic.slug).length }))
    .filter((t) => t.count > 0)
    .sort((a, b) => b.count - a.count);
}

export const SEARCH_PATH = "/health/search";
export const MAX_QUERY_LENGTH = 100;

const fold = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
/** The words of a search, lower-cased, without punctuation. */
export const searchWords = (q: string) => fold(q.slice(0, MAX_QUERY_LENGTH)).split(/[\s.,;:!?()[\]{}"'`\/\\|<>*_+=~@#$%^&\-\u2013\u2014]+/).filter(Boolean).slice(0, 8);

/**
 * Published articles that contain every word of the search, best match first: a word in the title counts most, then the topics and
 * the writer's name, then the description, then the text. Articles that match equally well are listed newest first.
 */
export function searchArticles(articles: HealthArticle[], query: string): HealthArticle[] {
  const words = searchWords(query);
  if (words.length === 0) return [];
  const scored: { article: HealthArticle; score: number }[] = [];
  for (const article of articles) {
    const fields: [string, number][] = [
      [fold(article.title), 8],
      [fold((article.topics ?? []).map((t) => topicBySlug(t)?.label ?? "").join(" ")), 5],
      [fold([article.author?.name, article.reviewer?.name, article.author?.organisation].filter(Boolean).join(" ")), 5],
      [fold(article.description), 3],
      [fold(article.content), 1],
    ];
    let score = 0;
    for (const w of words) {
      const best = Math.max(0, ...fields.filter(([text]) => text.includes(w)).map(([, weight]) => weight));
      if (best === 0) { score = 0; break; }
      score += best;
    }
    if (score > 0) scored.push({ article, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || b.article.publishedAt.localeCompare(a.article.publishedAt))
    .map((s) => s.article);
}
