"use client";

import { usePathname } from "next/navigation";
import PatientBottomNav from "@/components/patient/PatientBottomNav";
import InstallPrompt from "@/components/patient/InstallPrompt";
import ChatWidget from "@/components/patient/ChatWidget";
import LocationDetector from "@/components/patient/LocationDetector";
import ConsentBanner from "@/components/ConsentBanner";
import GoogleTag from "@/components/GoogleTag";

// Every route on this site is the patient portal, and each page renders its own PatientTopBar /
// PatientFooter. The only pages that skip the app-style bottom nav + install banner are the
// focused ones: the OTP login (nothing to navigate away to mid-flow), the offline fallback
// (its links can't work with no connection), and the internal admin tool (not a patient page).
const BARE_ROUTES = ["/login", "/offline", "/admin"];

export default function LayoutWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isBare = BARE_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));

  return (
    <>
      {children}
      {/* Tracking notice + opt-out on every patient page (not the internal admin tool). */}
      {!pathname.startsWith("/admin") && <ConsentBanner />}
      {/* Google Analytics: production only, and only after the visitor accepted (see src/lib/googleTag.ts). */}
      {!pathname.startsWith("/admin") && <GoogleTag />}
      {!isBare && (
        <>
          {/* Takes the location by default for the whole site; the home page and Vita share it. */}
          <LocationDetector />
          <PatientBottomNav />
          <InstallPrompt />
          <ChatWidget />
        </>
      )}
    </>
  );
}
