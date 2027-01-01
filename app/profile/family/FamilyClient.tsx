"use client";

import FamilyMembersPanel from "@/components/patient/FamilyMembersPanel";
import ProfileShell, { Loading, LoginNeeded } from "@/components/patient/ProfileShell";
import { usePatientAuth } from "@/hooks/usePatientAuth";
import { useTranslation } from "@/lib/i18n/I18nContext";

export default function FamilyClient() {
  const { t } = useTranslation();
  const { isLoggedIn, isLoading } = usePatientAuth();
  if (isLoading) return <ProfileShell><Loading /></ProfileShell>;
  if (!isLoggedIn) return <LoginNeeded title={t("nav.family")} text={t("family.loginFirst")} next="/profile/family" />;
  return <ProfileShell><FamilyMembersPanel /></ProfileShell>;
}
