import type { Metadata } from "next";
import HomeClient from "../home-client";
import { getAllDoctors, getWhatsAppEntryQrCodeDataUrl } from "@/lib/api/server";
import { SITE_URL } from "@/lib/site";
import { hiDescriptions, hiTitles, languageAlternates } from "@/lib/seo/hindi";

// Hindi home page (/hi), linked to / with hreflang. The page's words come from the Hindi dictionary (the language
// follows the /hi address, see I18nContext); the title and description are Hindi here.

export const revalidate = 3600;

export const metadata: Metadata = {
  title: { absolute: hiTitles.home },
  description: hiDescriptions.home,
  alternates: languageAlternates("/", "hi", true),
  openGraph: {
    title: hiTitles.home,
    description: hiDescriptions.home,
    url: "/hi",
    type: "website",
    locale: "hi_IN",
    images: [{ url: `${SITE_URL}/api/og`, width: 1200, height: 630, alt: "डॉक्टर देखो" }],
  },
};

export default async function HindiHomePage() {
  const { doctors } = await getAllDoctors();
  const whatsAppQrCodeDataUrl = await getWhatsAppEntryQrCodeDataUrl();
  return <HomeClient initialDoctors={doctors} whatsAppQrCodeDataUrl={whatsAppQrCodeDataUrl} />;
}
