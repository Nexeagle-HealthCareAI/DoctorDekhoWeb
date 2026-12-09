import { SITE_URL } from "@/lib/site";

// A page that sets its own `openGraph` object does not inherit the layout's `images`, so each such page names
// this card itself. Same 1200x630 branded card the home page and doctor pages use.
export const DEFAULT_OG_IMAGES = [
  { url: `${SITE_URL}/api/og`, width: 1200, height: 630, alt: "Doctor Dekho by NexEagle" },
];
