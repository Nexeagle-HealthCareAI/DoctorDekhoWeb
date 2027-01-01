"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useTranslation } from "@/lib/i18n/I18nContext";
import AskVita from "./AskVita";
import PatientTopBar from "./PatientTopBar";

/** The patient's own pages (My visits, Family, profile, health records, login): one simple column on every size. */
export default function ProfileShell({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col bg-dd-ground pb-6 text-[15px] leading-[1.4] text-dd-ink">
      <PatientTopBar showBackButton />
      <div className="mx-auto flex w-full max-w-[640px] flex-1 flex-col px-4 py-5 md:py-7">
        {children}
        <AskVita className="mt-4 self-start" />
      </div>
    </main>
  );
}

export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-4">
      <h1 className="font-display text-[22px] font-bold leading-tight tracking-[-0.02em] text-dd-ink md:text-[26px]">{children}</h1>
      {sub && <p className="mt-1 text-sm text-dd-dim md:text-[15px]">{sub}</p>}
    </div>
  );
}

export function Loading() {
  const { t } = useTranslation();
  return <p role="status" className="py-10 text-center text-dd-dim">{t("account.loading")}</p>;
}

/** What a signed-out person sees on a page that needs their account. */
export function LoginNeeded({ title, text, next }: { title: string; text: string; next: string }) {
  const { t } = useTranslation();
  return (
    <ProfileShell>
      <PageTitle sub={text}>{title}</PageTitle>
      <Link href={`/login?next=${encodeURIComponent(next)}`} className="flex h-[52px] items-center justify-center rounded-xl bg-dd-teal font-semibold text-white">{t("account.logIn")}</Link>
    </ProfileShell>
  );
}
