"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Clock, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { ARTICLE_STATUS_LABEL, TOPIC_STATUS_LABEL, type ArticleStatus, type ContributorMe, type TopicStatus } from "@/lib/contributor/types";
import { isDoctorRole } from "@/lib/contributor/types";

export const card = "bg-white rounded-[14px] border border-dd-line";
export const input = "w-full px-3.5 py-3 bg-white border-[1.5px] border-dd-edge rounded-xl text-base text-dd-ink placeholder:text-dd-dim focus:outline-none focus:border-dd-teal focus:ring-2 focus:ring-dd-teal disabled:opacity-60 disabled:cursor-not-allowed";
export const primaryBtn =
  "inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-dd-teal text-white font-semibold text-[15px] hover:bg-dd-deep disabled:opacity-50 transition active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dd-teal";
export const secondaryBtn =
  "inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white border-[1.5px] border-dd-teal text-dd-deep font-semibold text-[15px] hover:border-dd-teal disabled:opacity-50 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dd-teal";

export function Field({ label, htmlFor, error, hint, optional, children }: { label: string; htmlFor: string; error?: string; hint?: string; optional?: boolean; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-bold text-dd-ink">
        {label}{optional && <span className="font-normal text-dd-dim"> (optional)</span>}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-dd-dim">{hint}</p>}
      {error && <p role="alert" className="text-xs font-medium text-[#a3341a]">{error}</p>}
    </div>
  );
}

const TONES = {
  info: { box: "bg-dd-tint text-dd-deep border-dd-line", Icon: Info },
  warn: { box: "bg-[#fdf3e3] text-[#7a4a06] border-[#ecd3a6]", Icon: AlertTriangle },
  ok: { box: "bg-dd-tint text-dd-deep border-dd-line", Icon: CheckCircle2 },
} as const;

export function Banner({ tone = "info", children, className }: { tone?: keyof typeof TONES; children: ReactNode; className?: string }) {
  const { box, Icon } = TONES[tone];
  return (
    <div role={tone === "warn" ? "alert" : "status"} className={cn("flex gap-3 items-start rounded-[14px] border px-4 py-3 text-sm", box, className)}>
      <Icon className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 [&_a]:font-bold [&_a]:underline">{children}</div>
    </div>
  );
}

const CHIP = {
  slate: "bg-dd-ground text-dd-text",
  amber: "bg-[#fdf3e3] text-[#7a4a06]",
  red: "bg-[#fdf0ec] text-[#a3341a]",
  green: "bg-dd-tint text-dd-deep",
  sky: "bg-dd-tint text-dd-deep",
} as const;

export function Chip({ tone = "slate", children, icon }: { tone?: keyof typeof CHIP; children: ReactNode; icon?: ReactNode }) {
  return <span className={cn("inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap", CHIP[tone])}>{icon}{children}</span>;
}

export const ArticleStatusChip = ({ status }: { status: ArticleStatus }) => (
  <Chip tone={status === "PUBLISHED" ? "green" : status === "IN_REVIEW" ? "amber" : "slate"}>{ARTICLE_STATUS_LABEL[status]}</Chip>
);

export const TopicStatusChip = ({ status }: { status: TopicStatus }) => (
  <Chip tone={status === "DECLINED" ? "red" : status === "NEEDS_DETAIL" ? "sky" : status === "SUBMITTED" ? "amber" : "green"}>{TOPIC_STATUS_LABEL[status]}</Chip>
);

export const WaitingChip = ({ days }: { days: number }) => (
  <Chip tone={days >= 3 ? "red" : "amber"} icon={<Clock className="w-3.5 h-3.5" aria-hidden="true" />}>
    {days === 0 ? "Sent today" : `Waiting ${days} ${days === 1 ? "day" : "days"}`}
  </Chip>
);

/** Where the person's profile stands, and what that means for them. */
export function VerificationBanner({ me }: { me: ContributorMe }) {
  const doctor = isDoctorRole(me.role);
  if (me.status === "VERIFIED") {
    return <Banner tone="ok">{doctor ? "Registration verified. Your name and badge show on articles you review." : "Profile approved. You can write and submit articles."}</Banner>;
  }
  if (me.status === "REJECTED") {
    return <Banner tone="warn"><b>Your profile was not accepted.</b>{me.rejectReason ? ` Reason: ${me.rejectReason}.` : ""} Contact the NexEagle team to fix it.</Banner>;
  }
  return (
    <Banner tone="warn">
      <b>{doctor ? "Registration under verification" : "Profile waiting for approval"}</b>
      {doctor && me.registrationNumber ? ` (${me.registrationNumber}${me.registrationCouncil ? `, ${me.registrationCouncil}` : ""})` : ""}.{" "}
      {doctor
        ? "Anything you approve goes live once the team has verified your registration. You can write and send articles for review meanwhile."
        : "You can write and send articles for review meanwhile."}
    </Banner>
  );
}

export function PageTitle({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-dd-ink leading-tight">{title}</h1>
        {sub && <p className="text-dd-text mt-1">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export const BackLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="inline-block mb-4 text-sm font-semibold text-dd-dim hover:text-dd-teal">← {children}</Link>
);

export function Loading({ label = "Loading…" }: { label?: string }) {
  return <p className="text-dd-dim py-10 text-center" role="status">{label}</p>;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className={cn(card, "p-8 text-center")} role="alert">
      <p className="font-bold text-dd-ink mb-1">Could not load this page</p>
      <p className="text-dd-text text-sm mb-4">{message}</p>
      {onRetry && <button type="button" className={secondaryBtn} onClick={onRetry}>Try again</button>}
    </div>
  );
}
