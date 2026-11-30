import type { Metadata } from "next";
import ClinicLinkClient from "@/components/patient/unclaimed/ClinicLinkClient";

// A clinic's single-use answer link from WhatsApp. Private: never indexed.
export const metadata: Metadata = { title: "Patient request", robots: { index: false, follow: false } };

export default function ClinicRequestPage({ params }: { params: { token: string } }) {
  return <ClinicLinkClient token={params.token} />;
}
