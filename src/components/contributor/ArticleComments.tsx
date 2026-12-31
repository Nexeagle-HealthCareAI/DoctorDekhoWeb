"use client";

import { useEffect, useState } from "react";
import { Check, MessageSquare, X } from "lucide-react";
import { contributorApi } from "@/lib/contributor/client";
import { messageOf } from "@/lib/contributor/hooks";
import type { ArticleComment } from "@/lib/contributor/types";
import { input, primaryBtn } from "./ui";

/** Where a selection counts as "text of the article": the editor, or anything marked data-comment-root. */
const ARTICLE_TEXT = ".ProseMirror, [data-comment-root]";
const MAX_QUOTE = 500;
const ROLE: Record<string, string> = { AUTHOR: "Author", COAUTHOR: "Co-author", REVIEWER: "Reviewer" };

/** The words selected in the article just now, tidied to one line. Empty when nothing in the article is selected. */
export function selectedQuote(): string {
  const sel = typeof window === "undefined" ? null : window.getSelection();
  if (!sel || sel.isCollapsed || !sel.anchorNode) return "";
  const el = sel.anchorNode instanceof Element ? sel.anchorNode : sel.anchorNode.parentElement;
  if (!el?.closest(ARTICLE_TEXT)) return "";
  return sel.toString().split(/\s+/).filter(Boolean).join(" ").slice(0, MAX_QUOTE);
}

/**
 * Working comments on an article, for its author, co-authors and reviewer. Select some words in the article and the comment is
 * attached to them. Each comment can be marked done. Readers never see these.
 */
export default function ArticleComments({ slug, className = "", titleClass = "font-display font-bold text-slate-900" }: { slug: string; className?: string; titleClass?: string }) {
  const [comments, setComments] = useState<ArticleComment[] | null>(null);
  const [quote, setQuote] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showDone, setShowDone] = useState(false);

  useEffect(() => {
    let live = true;
    contributorApi.comments(slug).then((c) => { if (live) setComments(c); }).catch(() => { if (live) setComments([]); });
    return () => { live = false; };
  }, [slug]);

  // Remember the words the person selects in the article, so they are still there after the click into the comment box.
  useEffect(() => {
    const note = () => { const q = selectedQuote(); if (q) setQuote(q); };
    document.addEventListener("mouseup", note);
    document.addEventListener("keyup", note);
    return () => { document.removeEventListener("mouseup", note); document.removeEventListener("keyup", note); };
  }, []);

  const run = async (work: () => Promise<ArticleComment[]>, after?: () => void) => {
    setBusy(true);
    setError("");
    try { setComments(await work()); after?.(); } catch (e) { setError(messageOf(e)); } finally { setBusy(false); }
  };
  const add = () => {
    if (!body.trim()) return setError("Write your comment first.");
    void run(() => contributorApi.addComment(slug, body.trim(), quote || null), () => { setBody(""); setQuote(""); });
  };

  const open = (comments ?? []).filter((c) => !c.resolved);
  const done = (comments ?? []).filter((c) => c.resolved);
  const item = (c: ArticleComment) => (
    <li key={c.commentId} className={`rounded-xl border p-3 space-y-1.5 ${c.resolved ? "border-slate-100 bg-slate-50 opacity-70" : "border-slate-200 bg-white"}`}>
      {c.quote && <p className="text-xs text-slate-600 border-l-2 border-amber-300 pl-2 italic break-words">“{c.quote}”</p>}
      <p className="text-sm text-slate-800 whitespace-pre-wrap break-words">{c.body}</p>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] text-slate-500">{c.mine ? "You" : c.byName} · {ROLE[c.byRole] ?? "Contributor"}</p>
        {!c.resolved && (
          <button type="button" disabled={busy} className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-teal-ink hover:underline disabled:opacity-50"
            onClick={() => void run(() => contributorApi.resolveComment(slug, c.commentId))}>
            <Check className="w-3.5 h-3.5" aria-hidden="true" /> Mark done
          </button>
        )}
      </div>
    </li>
  );

  return (
    <section className={className} aria-labelledby="article-comments">
      <h2 id="article-comments" className={`${titleClass} flex items-center gap-2`}><MessageSquare className="w-4 h-4 text-slate-400" aria-hidden="true" /> Comments{open.length > 0 ? ` (${open.length})` : ""}</h2>
      <p className="text-xs text-slate-500">Select some words in the article to comment on them. Only the people working on this article see comments.</p>

      {open.length > 0 && <ul className="space-y-2 list-none p-0">{open.map(item)}</ul>}
      {done.length > 0 && (
        <>
          <button type="button" className="text-xs font-semibold text-slate-500 hover:text-slate-800" aria-expanded={showDone} onClick={() => setShowDone((v) => !v)}>
            {showDone ? "Hide" : "Show"} {done.length} done
          </button>
          {showDone && <ul className="space-y-2 list-none p-0">{done.map(item)}</ul>}
        </>
      )}

      <div className="space-y-2">
        {quote && (
          <p className="flex items-start gap-2 text-xs text-slate-600 border-l-2 border-amber-300 pl-2">
            <span className="flex-1 italic break-words">About: “{quote}”</span>
            <button type="button" aria-label="Comment on the whole article instead" className="text-slate-400 hover:text-slate-700" onClick={() => setQuote("")}><X className="w-3.5 h-3.5" aria-hidden="true" /></button>
          </p>
        )}
        <label htmlFor="article-comment-box" className="sr-only">Your comment</label>
        <textarea id="article-comment-box" rows={3} maxLength={2000} className={input} placeholder={quote ? "What should change here?" : "Add a comment"} value={body} onChange={(e) => setBody(e.target.value)} />
        {error && <p role="alert" className="text-xs font-medium text-red-600">{error}</p>}
        <button type="button" className={`${primaryBtn} !py-2`} disabled={busy} onClick={add}>Add comment</button>
      </div>
    </section>
  );
}
