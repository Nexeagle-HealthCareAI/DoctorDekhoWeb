"use client";

import ProfileNav from "@/components/patient/ProfileNav";
import ProfileShell, { Loading, LoginNeeded } from "@/components/patient/ProfileShell";
import ProfileSummaryCard from "@/components/patient/ProfileSummaryCard";
import { usePatientAuth } from "@/hooks/usePatientAuth";

export default function ProfileClient() {
  const { isLoggedIn, isLoading } = usePatientAuth();
  if (isLoading) return <ProfileShell><Loading /></ProfileShell>;
  if (!isLoggedIn) return <LoginNeeded title="Your account" text="Log in to see your visits, family and health records on any phone." next="/profile" />;
  return (
    <ProfileShell>
      <div className="flex flex-col gap-3">
        <ProfileSummaryCard />
        <ProfileNav />
      </div>
    </ProfileShell>
  );
}
