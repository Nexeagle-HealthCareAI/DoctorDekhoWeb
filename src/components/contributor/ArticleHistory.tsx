"use client";

import { AlertTriangle, CheckCircle2, MessageSquare, PenLine, Send, Undo2, UserCheck } from "lucide-react";
import type { ReactNode } from "react";
import { contributorApi } from "@/lib/contributor/client";
import { useLoad } from "@/lib/contributor/hooks";
import type { ArticleHistoryEntry } from "@/lib/contributor/types";
import { formatDate } from "@/lib/health-wiki/format";
import { cn } from "@/lib/utils";
import { card } from "./ui";

type Tone = "green" | "amber" | "red" | "slate";

// What each action looks like. Anything the page does not know yet still shows, as a plain grey line.
const LOOK: Record<string, { tone: Tone; icon: ReactNode }> = {
  SELF_PUBLISHED: { tone: "green", icon: <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> },
  PUBLISHED: { tone: "green", icon: <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> },
  APPROVED: { tone: "green", icon: <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> },
  REVISION_APPLIED: { tone: "green", icon: <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> },
  PUT_BACK_LIVE: { tone: "green", icon: <Undo2 className="w-4 h-4" aria-hidden="true" /> },
  REVIEWER_APPROVED: { tone: "green", icon: <UserCheck className="w-4 h-4" aria-hidden="true" /> },
  PULLED_BACK: { tone: "amber", icon: <AlertTriangle className="w-4 h-4" aria-hidden="true" /> },
  UNPUBLISHED: { tone: "red", icon: <AlertTriangle className="w-4 h-4" aria-hidden="true" /> },
  SENT_BACK: { tone: "amber", icon: <MessageSquare className="w-4 h-4" aria-hidden="true" /> },
  REVIEWER_REQUESTED_CHANGES: { tone: "amber", icon: <MessageSquare className="w-4 h-4" aria-hidden="true" /> },
  SUBMITTED: { tone: "slate", icon: <Send className="w-4 h-4" aria-hidden="true" /> },
};
const FALLBACK = { tone: "slate" as Tone, icon: <PenLine className="w-4 h-4" aria-hidden="true" /> };

const DOT: Record<Tone, string> = {
  green: "bg-dd-tint text-dd-deep border-dd-line",
  amber: "bg-[#fdf3e3] text-[#7a4a06] border-[#ecd3a6]",
  red: "bg-[#fdf0ec] text-[#a3341a] border-[#b3361b]",
  slate: "bg-dd-ground text-dd-text border-dd-line",
};

function Row({ e, last }: { e: ArticleHistoryEntry; last: boolean }) {
  const look = LOOK[e.kind] ?? FALLBACK;
  return (
    <li className="flex gap-3">
      <div className="flex flex-col items-center">
        <span className={cn("w-8 h-8 rounded-full border flex items-center justify-center shrink-0", DOT[look.tone])}>{look.icon}</span>
        {!last && <span className="w-px flex-1 bg-dd-line my-1" aria-hidden="true" />}
      </div>
      <div className={cn("min-w-0 flex-1", !last && "pb-5")}>
        <p className="font-bold text-dd-ink text-sm">{e.action}</p>
        <p className="text-xs text-dd-dim">{e.byMe ? "You" : e.actor} · {formatDate(e.at)}</p>
        {e.detail && <p className="mt-2 rounded-xl bg-dd-ground border border-dd-line px-3 py-2 text-sm text-dd-text whitespace-pre-line">{e.detail}</p>}
      </div>
    </li>
  );
}

/** What has happened to this article, newest first: your own steps, the reviewer's, and anything the NexEagle team did. */
export default function ArticleHistory({ slug }: { slug: string }) {
  const h = useLoad<ArticleHistoryEntry[]>(() => contributorApi.articleHistory(slug), [slug]);
  return (
    <section className={cn(card, "p-5 sm:p-6 mt-8")} aria-labelledby="article-history">
      <h2 id="article-history" className="font-display font-bold text-dd-ink mb-4">History</h2>
      {h.loading && <p className="text-sm text-dd-dim" role="status">Loading…</p>}
      {h.error && !h.loading && (
        <p className="text-sm text-dd-text" role="alert">
          {h.error} <button type="button" onClick={h.reload} className="font-bold underline">Try again</button>
        </p>
      )}
      {!h.loading && !h.error && (h.data?.length ? (
        <ol>{h.data.map((e, i) => <Row key={`${e.at}-${e.kind}-${i}`} e={e} last={i === h.data!.length - 1} />)}</ol>
      ) : (
        <p className="text-sm text-dd-dim">Nothing yet. Each step on this article will show here.</p>
      ))}
    </section>
  );
}
