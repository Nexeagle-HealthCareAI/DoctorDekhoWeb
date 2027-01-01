"use client";

import PersonalInformationPanel from "@/components/patient/PersonalInformationPanel";
import ProfileShell, { Loading, LoginNeeded } from "@/components/patient/ProfileShell";
import { usePatientAuth } from "@/hooks/usePatientAuth";

export default function PersonalInformationClient() {
  const { isLoggedIn, isLoading } = usePatientAuth();
  if (isLoading) return <ProfileShell><Loading /></ProfileShell>;
  if (!isLoggedIn) return <LoginNeeded title="Personal Information" text="Log in to see and change your details." next="/profile/personal-information" />;
  return <ProfileShell><PersonalInformationPanel /></ProfileShell>;
}
