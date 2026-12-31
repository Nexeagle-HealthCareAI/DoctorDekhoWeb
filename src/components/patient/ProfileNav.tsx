"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { BookOpen, Calendar, ChevronRight, FolderHeart, HelpCircle, PenLine, User, Users } from "lucide-react";
import { openContributorArea, useContributorTag } from "@/hooks/useContributorTag";
import { usePatientAuth } from "@/hooks/usePatientAuth";
import { CONTRIBUTOR_ENABLED } from "@/lib/contributor/session";
import { cn } from "@/lib/utils";

interface Row {
  key: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  href?: string;
  onClick?: () => void;
  busy?: boolean;
  tone?: "teal";
}

/**
 * The sections of the signed-in account, as one list. It is the profile page itself. Sign out is not here: it is in the top bar menu.
 */
export default function ProfileNav({ className = "" }: { className?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isLoggedIn } = usePatientAuth();
  const tag = useContributorTag(isLoggedIn).data;
  const [opening, setOpening] = useState(false);

  // A contributor goes straight in (their number was just proven by this login); someone invited who has not finished goes through the join steps.
  const openArea = async () => {
    setOpening(true);
    const r = await openContributorArea();
    if (r.ok) {
      router.push("/contribute");
      return;
    }
    toast.error(r.message ?? "Could not open your Health Wiki area. Try again.");
    setOpening(false);
  };

  const rows: Row[] = [
    { key: "info", label: "Personal Information", icon: <User className="w-5 h-5" />, href: "/profile/personal-information" },
    { key: "family", label: "Family", hint: "Keep your child's and family's health records", icon: <Users className="w-5 h-5" />, href: "/profile/family" },
    { key: "appointments", label: "My visits", icon: <Calendar className="w-5 h-5" />, href: "/appointments" },
    { key: "locker", label: "Health Locker", icon: <FolderHeart className="w-5 h-5" />, href: "/profile/health-locker" },
  ];
  // Health Wiki is in this menu only for contributors. A patient who is not one sees nothing about it here (the Health Wiki itself is open to
  // everyone from the top bar menu and the footer, and they can still join from there).
  if (CONTRIBUTOR_ENABLED && tag?.isContributor) {
    if (tag.status === "INVITED") {
      // Invited by the team but the profile is not finished
      rows.push({ key: "finish", label: "Complete your Health Wiki profile", hint: "The team invited you. Finish your details to start writing", icon: <PenLine className="w-5 h-5" />, href: "/contribute/register" });
    } else {
      rows.push({ key: "mine", label: opening ? "Opening…" : "My Health Wiki articles", hint: "Write, review and track your articles and topics", icon: <BookOpen className="w-5 h-5" />, onClick: openArea, busy: opening, tone: "teal" });
    }
  }
  rows.push({ key: "help", label: "Help & Support", icon: <HelpCircle className="w-5 h-5" />, href: "mailto:info@nexeagle.com" });

  const cell = (r: Row) => {
    // the profile page itself opens on the first section, so it counts as Personal Information
    const active = r.href ? pathname === r.href : false;
    const base = cn(
      "w-full text-left flex items-center gap-4 p-4 border-b border-dd-line last:border-b-0 hover:bg-dd-ground active:bg-dd-ground disabled:opacity-60",
      active && "bg-dd-tint hover:bg-dd-tint"
    );
    const inner = (
      <>
        <span className={cn("w-10 h-10 shrink-0 rounded-xl flex items-center justify-center", r.tone === "teal" || active ? "bg-dd-tint text-dd-teal" : "bg-dd-ground text-dd-dim")}>{r.icon}</span>
        <span className="flex-1 min-w-0">
          <span className={cn("block font-semibold text-sm", active ? "text-dd-teal" : "text-dd-ink")}>{r.label}</span>
          {r.hint && <span className="block text-[13px] text-dd-dim mt-0.5">{r.hint}</span>}
        </span>
        <ChevronRight className="w-4 h-4 text-dd-edge" aria-hidden="true" />
      </>
    );
    if (r.onClick) return <button key={r.key} type="button" onClick={r.onClick} disabled={r.busy} className={base}>{inner}</button>;
    if (r.href?.startsWith("mailto:")) return <a key={r.key} href={r.href} className={base}>{inner}</a>;
    return <Link key={r.key} href={r.href!} aria-current={active ? "page" : undefined} className={base}>{inner}</Link>;
  };

  return (
    <nav aria-label="Your account" className={cn("bg-white rounded-[14px] border border-dd-line overflow-hidden", className)}>
      {rows.map(cell)}
    </nav>
  );
}
