import { MetadataRoute } from 'next';
import { SITE_URL, IS_PRODUCTION_SITE } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  // Dev (doctordekho-dev.*) serves the same content as prod under a different host --
  // keep it out of search indexes so it can't compete with, or be mistaken for, the real site.
  if (!IS_PRODUCTION_SITE) {
    return { rules: [{ userAgent: '*', disallow: '/' }] };
  }

  // A crawler that finds a group naming it follows only that group and ignores '*', so every named group repeats the
  // private paths. Without this, the AI and Bing groups below would be let into /requests and /contribute.
  // /contribute holds personal details and unpublished drafts; /requests and /clinic are a patient's or clinic's private links (all noindex too).
  const PRIVATE = ['/admin', '/contribute', '/my-page', '/requests', '/clinic'];
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: PRIVATE },
      // Named, so the intent is plain: AI search and answer engines may read the public pages. OAI-SearchBot and
      // ChatGPT-User are ChatGPT search and the pages it opens; Claude-SearchBot and Claude-User the same for Claude;
      // PerplexityBot for Perplexity. Bingbot also feeds Copilot and ChatGPT's web search.
      {
        userAgent: ['OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'ClaudeBot', 'anthropic-ai', 'PerplexityBot', 'Bingbot'],
        allow: '/',
        disallow: PRIVATE,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
