import Link from "next/link";
import PatientFooter from "@/components/patient/PatientFooter";
import PatientTopBar from "@/components/patient/PatientTopBar";

export default function DoctorNotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-dd-ground text-base text-dd-ink">
      <PatientTopBar showBackButton />
      <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-7">
        <h1 className="font-display text-[26px] font-bold leading-tight tracking-[-0.02em]">Doctor not found</h1>
        <p className="mt-2 text-dd-text">This doctor may no longer be listed, or the link is out of date.</p>
        <Link href="/" className="mt-5 inline-flex h-[52px] items-center rounded-xl bg-dd-teal px-5 font-semibold text-white">Find a doctor</Link>
      </main>
      <PatientFooter />
    </div>
  );
}
