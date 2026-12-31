"use client";

import Link from "next/link";
import { useState } from "react";
import { BadgeCheck, Flag, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { contributorApi } from "@/lib/contributor/client";
import { messageOf } from "@/lib/contributor/hooks";
import { REPLY_ROLE_LABEL, type ReaderComment } from "@/lib/health-wiki/readerComments";
import { cn } from "@/lib/utils";
import { Chip, card, primaryBtn, secondaryBtn } from "./ui";

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const publicPath = (c: ReaderComment) => `${c.articleType === "SECTOR_UPDATE" ? "/insights" : "/health/conditions"}/${c.articleSlug}`;
const needsYou = (c: ReaderComment) => !c.takenDown && (c.held || (c.newReports ?? 0) > 0);

function Item({ c, onChange }: { c: ReaderComment; onChange: (next: ReaderComment) => void }) {
  const [replying, setReplying] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  const act = async (what: "allow" | "seen" | "reply", done: string) => {
    if (what === "reply" && text.trim().length < 3) return toast.error("Write your reply first.");
    setBusy(true);
    try {
      onChange(await contributorApi.readerCommentAction(c.id, what, what === "reply" ? text.trim() : undefined));
      if (what === "reply") { setText(""); setReplying(false); }
      toast.success(done);
    } catch (e) {
      toast.error(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={cn(card, "p-5 space-y-3", needsYou(c) && "border-amber-300")}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <b className="text-slate-900">{c.name}</b>
        <span className="text-slate-500">· <time dateTime={c.createdAt}>{when(c.createdAt)}</time></span>
        {c.takenDown && <Chip tone="slate">Taken down by the NexEagle team</Chip>}
        {!c.takenDown && c.held && <Chip tone="amber" icon={<ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />}>Held: not shown to readers yet</Chip>}
        {!c.takenDown && (c.newReports ?? 0) > 0 && <Chip tone="amber" icon={<Flag className="w-3.5 h-3.5" aria-hidden="true" />}>Reported by {c.newReports} {c.newReports === 1 ? "reader" : "readers"}</Chip>}
      </div>
      <p className="text-xs text-slate-500">On <Link href={publicPath(c)} className="font-semibold text-slate-700 hover:text-brand-teal hover:underline">{c.articleTitle}</Link></p>
      <p className={cn("text-base leading-relaxed whitespace-pre-line break-words", c.takenDown ? "text-slate-500 line-through" : "text-slate-800")}>{c.body}</p>
      {c.takenDown && <p className="text-sm text-slate-700 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2">Readers no longer see this comment.{c.takenDownReason ? ` Reason: ${c.takenDownReason}` : ""}</p>}

      {c.replies.length > 0 && (
        <ul className="list-none p-0 ml-2 pl-4 border-l-2 border-teal-100 space-y-3" aria-label={`Replies to ${c.name}`}>
          {c.replies.map((r) => (
            <li key={r.id}>
              <p className="text-sm flex flex-wrap items-center gap-x-2">
                <b className="text-slate-900">{r.name}</b>
                <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 border border-teal-100 px-1.5 py-0.5 text-[11px] font-bold text-brand-teal-ink"><BadgeCheck className="w-3 h-3" aria-hidden="true" />{REPLY_ROLE_LABEL[r.role] ?? "Author"}</span>
                <span className="text-slate-500">· {when(r.createdAt)}</span>
              </p>
              <p className={cn("text-sm whitespace-pre-line break-words mt-0.5", r.takenDown ? "text-slate-500 line-through" : "text-slate-800")}>{r.body}</p>
              {r.takenDown && <p className="text-xs text-slate-600 mt-0.5">Taken down by the NexEagle team.{r.takenDownReason ? ` Reason: ${r.takenDownReason}` : ""}</p>}
            </li>
          ))}
        </ul>
      )}

      {c.takenDown ? null : replying ? (
        <div className="space-y-2">
          <label htmlFor={`reply-${c.id}`} className="block text-sm font-bold text-slate-900">Your reply, shown to everyone under this comment</label>
          <textarea id={`reply-${c.id}`} rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} autoFocus
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 focus:outline-none focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/20" />
          <div className="flex gap-2">
            <button type="button" className={cn(primaryBtn, "!px-4 !py-2")} disabled={busy} onClick={() => act("reply", "Your reply is posted.")}>{busy ? "Posting…" : "Post reply"}</button>
            <button type="button" className={cn(secondaryBtn, "!px-4 !py-2")} disabled={busy} onClick={() => setReplying(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {c.held && <button type="button" className={cn(primaryBtn, "!px-4 !py-2")} disabled={busy} onClick={() => act("allow", "The comment now shows to readers.")}>Allow this comment</button>}
          {!c.held && <button type="button" className={cn(secondaryBtn, "!px-4 !py-2")} disabled={busy} onClick={() => setReplying(true)}>Reply</button>}
          {(c.newReports ?? 0) > 0 && <button type="button" className={cn(secondaryBtn, "!px-4 !py-2")} disabled={busy} onClick={() => act("seen", "Marked as looked at.")}>I have looked at it</button>}
        </div>
      )}
    </li>
  );
}

/** Readers' comments on the articles a person wrote, co-wrote or reviewed. What needs them comes first. Nothing can be removed. */
export default function ReaderCommentsInbox({ comments, onChange }: { comments: ReaderComment[]; onChange: (next: ReaderComment) => void }) {
  const waiting = comments.filter(needsYou);
  const rest = comments.filter((c) => !needsYou(c));
  if (comments.length === 0) {
    return (
      <div className={cn(card, "p-8 text-center")}>
        <p className="font-bold text-slate-900">No comments yet</p>
        <p className="text-sm text-slate-600 mt-1">When a reader comments on one of your live articles, it appears here.</p>
      </div>
    );
  }
  return (
    <div className="space-y-8">
      {waiting.length > 0 && (
        <section aria-labelledby="rc-waiting">
          <h2 id="rc-waiting" className="font-display text-lg font-extrabold text-slate-900 mb-3">Needs you ({waiting.length})</h2>
          <ul className="list-none p-0 m-0 space-y-4">{waiting.map((c) => <Item key={c.id} c={c} onChange={onChange} />)}</ul>
        </section>
      )}
      {rest.length > 0 && (
        <section aria-labelledby="rc-all">
          <h2 id="rc-all" className="font-display text-lg font-extrabold text-slate-900 mb-3">{waiting.length > 0 ? "Other comments" : "Comments"}</h2>
          <ul className="list-none p-0 m-0 space-y-4">{rest.map((c) => <Item key={c.id} c={c} onChange={onChange} />)}</ul>
        </section>
      )}
    </div>
  );
}
