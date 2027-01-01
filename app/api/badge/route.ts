import { NextResponse, type NextRequest } from "next/server";
import { EAGLE_PNG, EAGLE_RATIO } from "@/lib/seo/eagle";
import { validSlug } from "@/lib/seo/doctorLinks";

// The "Find me on Doctor Dekho" badge a doctor puts on their clinic's website (see /doctors/{slug}/share). A small
// SVG, so it is sharp everywhere and needs no font download. When it is shown on another site, the CMS is told which
// page it is on (the browser's Referer), so the team can see where the badges are without asking: Marketing → Doctor
// profiles. Nothing about the visitor is sent.

const CMS_API_URL = (process.env.NEXT_PUBLIC_CMS_API_URL || "https://cms-api.nexeagle.com").replace(/\/+$/, "");

const TEXT = {
  en: { top: "Find me on", bottom: "Book an appointment" },
  hi: { top: "मुझसे मिलें", bottom: "अपॉइंटमेंट बुक करें" },
};

function svg(lang: "en" | "hi"): string {
  const t = TEXT[lang];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="64" viewBox="0 0 220 64" role="img" aria-label="${t.top} Doctor Dekho">
<rect x="0.5" y="0.5" width="219" height="63" rx="14" fill="#ffffff" stroke="#15796f"/>
<image href="${EAGLE_PNG}" x="11" y="${32 - 21 / EAGLE_RATIO}" width="42" height="${42 / EAGLE_RATIO}"/>
<text x="60" y="22" font-family="Arial, Helvetica, sans-serif" font-size="11" fill="#4d5a70">${t.top}</text>
<text x="60" y="40" font-family="Arial, Helvetica, sans-serif" font-size="17" font-weight="700" fill="#0e2144">Doctor <tspan fill="#15796f">Dekho</tspan></text>
<text x="60" y="55" font-family="Arial, Helvetica, sans-serif" font-size="10" fill="#4d5a70">${t.bottom}</text>
</svg>`;
}

export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("d") ?? "";
  const lang = req.nextUrl.searchParams.get("lang") === "hi" ? "hi" : "en";
  const referer = req.headers.get("referer");
  if (validSlug(slug) && referer) {
    try {
      const page = new URL(referer);
      const own = page.host === req.nextUrl.host || page.host.endsWith("doctordekho.nexeagle.com") || page.host.endsWith("nexeagle.com");
      if (!own && (page.protocol === "https:" || page.protocol === "http:")) {
        // Fire and forget: the badge never waits for the CMS.
        void fetch(`${CMS_API_URL}/api/v1/website/public/doctordekho/badge-seen`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug, page: `${page.origin}${page.pathname}` }),
          cache: "no-store",
        }).catch(() => undefined);
      }
    } catch {
      /* a malformed Referer is ignored */
    }
  }
  return new NextResponse(svg(lang), {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      // Each browser keeps it a day; shared caches do not, so each site that shows it is still seen.
      "Cache-Control": "private, max-age=86400",
      "X-Robots-Tag": "noindex",
    },
  });
}
