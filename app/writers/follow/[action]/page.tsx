import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import PatientTopBar from "@/components/patient/PatientTopBar";
import PatientFooter from "@/components/patient/PatientFooter";
import FollowAnswer from "./FollowAnswer";

// /writers/follow/confirm?t=… and /writers/follow/stop?t=…: where the links in follower emails lead. Private to the person who
// got the email, so search engines are told to stay away.

export const metadata: Metadata = { title: "Follow a writer", robots: { index: false, follow: false } };

export default function FollowAnswerPage({ params }: { params: { action: string } }) {
  if (params.action !== "confirm" && params.action !== "stop") notFound();
  return (
    <div className="min-h-screen bg-dd-ground flex flex-col font-sans text-dd-ink">
      <PatientTopBar showBackButton />
      <main className="flex-1 px-4 py-12 sm:py-20">
        <Suspense fallback={null}><FollowAnswer action={params.action} /></Suspense>
      </main>
      <PatientFooter />
    </div>
  );
}
