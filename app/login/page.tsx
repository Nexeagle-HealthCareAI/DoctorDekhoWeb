"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import PhoneVerification from "@/components/patient/PhoneVerification";
import ProfileShell, { PageTitle } from "@/components/patient/ProfileShell";
import { usePatientAuth } from "@/hooks/usePatientAuth";
import { useTranslation } from "@/lib/i18n/I18nContext";

/** Where to go after the login: the page that asked for it, only ever one of this site's own. */
function nextPage(): string {
  const next = new URLSearchParams(window.location.search).get("next") ?? "";
  return /^\/(?![/\\])/.test(next) ? next : "/appointments";
}

export default function LoginPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const { isLoggedIn } = usePatientAuth();

  useEffect(() => {
    if (isLoggedIn) router.replace(nextPage());
  }, [isLoggedIn, router]);

  return (
    <ProfileShell>
      <PageTitle sub={t("login.sub")}>{t("login.title")}</PageTitle>
      <PhoneVerification onVerified={() => router.replace(nextPage())} />
    </ProfileShell>
  );
}
