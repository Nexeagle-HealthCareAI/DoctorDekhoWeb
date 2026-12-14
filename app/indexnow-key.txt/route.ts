import { IS_PRODUCTION_SITE } from "@/lib/site";

// GET /indexnow-key.txt: the site's IndexNow key, which proves to Bing that the NexEagle CMS may tell it about new and
// changed pages here (Manage Website → Health). The CMS makes and keeps the key; this only shows it. Live site only.
const CMS_API_URL = (process.env.NEXT_PUBLIC_CMS_API_URL || "https://cms-api.nexeagle.com").replace(/\/+$/, "");
export const revalidate = 600;

export async function GET() {
  if (!IS_PRODUCTION_SITE) return new Response("Not found", { status: 404 });
  try {
    const res = await fetch(`${CMS_API_URL}/api/v1/website/public/doctordekho/indexnow-key`, { next: { revalidate: 600 }, signal: AbortSignal.timeout(5000) });
    const key = (await res.text()).trim();
    if (!res.ok || !/^[a-zA-Z0-9-]{8,128}$/.test(key)) return new Response("Not found", { status: 404 });
    return new Response(key, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=600" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
