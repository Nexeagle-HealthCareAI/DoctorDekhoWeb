import type { Metadata } from "next";
import PatientTopBar from "@/components/patient/PatientTopBar";
import PatientFooter from "@/components/patient/PatientFooter";
import HelpCallForm from "@/components/patient/unclaimed/HelpCallForm";

export const metadata: Metadata = {
  title: "Call me back",
  description: "Not sure which doctor to see? A Doctor Dekho helper will call you, free, to help you choose a doctor and book.",
  robots: { index: false, follow: true },
};

// Reached from Vita ("Ask a person to call me") and from searches that find no doctor.
export default function CallMeBackPage({ searchParams }: { searchParams: { from?: string; town?: string } }) {
  const from = searchParams.from === "vita" ? "vita" : searchParams.from === "empty_search" ? "empty_search" : "list";
  return (
    <div className="min-h-screen bg-dd-ground pb-24">
      <PatientTopBar showBackButton={true} />
      <main className="mx-auto max-w-md px-4 py-6">
        <HelpCallForm fromPage={from} town={searchParams.town?.slice(0, 60)} />
      </main>
      <PatientFooter />
    </div>
  );
}
