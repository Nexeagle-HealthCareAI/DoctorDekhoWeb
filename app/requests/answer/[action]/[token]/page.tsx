import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AnswerClient, { type AnswerAction } from "@/components/patient/unclaimed/AnswerClient";

// Opened from a WhatsApp button. Private to the patient: never indexed.
export const metadata: Metadata = { title: "Your appointment request", robots: { index: false, follow: false } };

const ACTIONS: AnswerAction[] = ["cant-come", "accept", "other-doctor", "went", "didnt-go", "followup-yes", "followup-no"];

export default function AnswerPage({ params }: { params: { action: string; token: string } }) {
  if (!ACTIONS.includes(params.action as AnswerAction)) notFound();
  return <AnswerClient token={params.token} action={params.action as AnswerAction} />;
}
