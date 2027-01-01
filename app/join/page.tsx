import type { Metadata } from "next";
import JoinClient from "./JoinClient";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/openGraph";

// The root layout's title template appends "| Doctor Dekho".
export const metadata: Metadata = {
  title: "Doctors: make your own page",
  description: "Patients in Purnea, Kishanganj and nearby towns find you by name, see when you sit, and ask for a visit. See how your page will look, then send us your details.",
  alternates: { canonical: "/join" },
  openGraph: { title: "Your own page on Doctor Dekho", description: "See how your page will look, then send us your details on WhatsApp.", url: "/join", type: "website", images: DEFAULT_OG_IMAGES },
};

export default function JoinPage() {
  return <JoinClient />;
}
