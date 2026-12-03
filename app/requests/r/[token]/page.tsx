import type { Metadata } from "next";
import AnswerClient from "@/components/patient/unclaimed/AnswerClient";

// "Track your request" from WhatsApp: where the request is, and doctors to book now when the clinic couldn't take it. Never indexed.
export const metadata: Metadata = { title: "Your appointment request", robots: { index: false, follow: false } };

export default function TrackPage({ params }: { params: { token: string } }) {
  return <AnswerClient token={params.token} action="track" />;
}
