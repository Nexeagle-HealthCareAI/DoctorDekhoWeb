"use client";

import { useEffect, useId, useState } from "react";
import { BadgeCheck, Flag, MessageSquare } from "lucide-react";
import { BODY_MAX, NAME_MAX, REPLY_ROLE_LABEL, commentProblem, type ReaderComment, type ReaderCommentsData } from "@/lib/health-wiki/readerComments";

// Readers' comments under an article. Anyone comments with a name, no account. Loaded in the browser after the page, so the
// article itself stays cached and fast. A comment is never removed; a reader can report one to the article's people.

const NAME_KEY = "hw-comment-name";
const when = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const remembered = () => { try { return localStorage.getItem(NAME_KEY) ?? ""; } catch { return ""; } };

export default function ReaderComments({ slug, medical }: { slug: string; medical: boolean }) {
  const [data, setData] = useState<ReaderCommentsData | null>(null);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reported, setReported] = useState<Record<string, string>>({});
  const id = useId();
  const base = `/api/public/health-articles/${encodeURIComponent(slug)}/comments`;

  useEffect(() => {
    let alive = true;
    setName(remembered());
    fetch(base).then(async (r) => { if (!r.ok) throw new Error(); return (await r.json()) as ReaderCommentsData; })
      .then((d) => { if (alive) setData(d); }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [base]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = commentProblem(name, body);
    if (problem) return setError(problem);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, body }) });
      const d = (await res.json().catch(() => ({}))) as { message?: string; comment?: ReaderComment };
      if (!res.ok) return setError(d.message ?? "Something went wrong. Please try again.");
      try { localStorage.setItem(NAME_KEY, name.trim()); } catch { /* the name is simply not remembered */ }
      setBody("");
      setNotice(d.message ?? "Your comment is posted.");
      const posted = d.comment;
      if (posted && !posted.held) setData((cur) => (cur && !cur.comments.some((c) => c.id === posted.id) ? { ...cur, comments: [{ ...posted, replies: posted.replies ?? [] }, ...cur.comments] } : cur));
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const report = async (commentId: string) => {
    setReported((r) => ({ ...r, [commentId]: "Sending…" }));
    try {
      const res = await fetch(`${base}/${encodeURIComponent(commentId)}/report`, { method: "POST" });
      const d = (await res.json().catch(() => ({}))) as { message?: string };
      setReported((r) => ({ ...r, [commentId]: res.ok ? "Reported. Thank you." : d.message ?? "Could not report. Please try again." }));
    } catch {
      setReported((r) => ({ ...r, [commentId]: "Could not report. Please try again." }));
    }
  };

  // Comments are an extra: if they cannot be loaded the article still reads fine, so say nothing.
  if (failed || !data) return null;
  // Switched off and nothing was ever written: nothing to show.
  if (!data.open && data.comments.length === 0) return null;
  const count = data.comments.length;

  return (
    <section aria-labelledby={`${id}-h`} className="mt-12 pt-8 border-t border-slate-200">
      <h2 id={`${id}-h`} className="font-display text-xl font-extrabold text-slate-900 flex items-center gap-2">
        <MessageSquare className="w-5 h-5 text-slate-400" aria-hidden="true" /> {count === 0 ? "Comments" : `Comments (${count.toLocaleString("en-IN")})`}
      </h2>

      {data.open ? (
        <form onSubmit={submit} noValidate className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5 space-y-3">
          <div>
            <label htmlFor={`${id}-name`} className="block text-sm font-bold text-slate-900 mb-1">Your name</label>
            <input id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} autoComplete="name"
              className="w-full sm:max-w-xs min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 focus:outline-none focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/20" />
          </div>
          <div>
            <label htmlFor={`${id}-body`} className="block text-sm font-bold text-slate-900 mb-1">Your comment</label>
            <textarea id={`${id}-body`} value={body} onChange={(e) => setBody(e.target.value)} rows={4} maxLength={BODY_MAX} aria-describedby={`${id}-note`}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 focus:outline-none focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/20" />
          </div>
          <p id={`${id}-note`} className="text-xs text-slate-600">
            Shown to everyone with your name, and you cannot edit or remove it later. No web addresses, email addresses or phone numbers.
            {medical && " Comments are not medical advice: for your own health, please see a doctor."}
          </p>
          {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}
          {notice && <p role="status" className="text-sm font-semibold text-brand-teal-ink">{notice}</p>}
          <button type="submit" disabled={busy} className="min-h-[48px] px-6 rounded-xl bg-brand-teal-ink text-white text-sm font-bold hover:opacity-90 disabled:opacity-60 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal">
            {busy ? "Posting…" : "Post comment"}
          </button>
        </form>
      ) : (
        <p className="mt-4 text-sm text-slate-600">Comments are closed on this article.</p>
      )}

      {count === 0 ? (
        <p className="mt-6 text-sm text-slate-600">No comments yet. Be the first.</p>
      ) : (
        <ul className="mt-6 list-none p-0 m-0 space-y-6">
          {data.comments.map((c) => (
            <li key={c.id}>
              <p className="text-sm"><b className="text-slate-900">{c.name}</b> <span className="text-slate-500">· <time dateTime={c.createdAt}>{when(c.createdAt)}</time></span></p>
              <p className="text-base text-slate-800 leading-relaxed whitespace-pre-line break-words mt-1">{c.body}</p>
              {reported[c.id] ? (
                <p role="status" className="text-xs text-slate-500 mt-1">{reported[c.id]}</p>
              ) : (
                <button type="button" onClick={() => report(c.id)} className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 min-h-[32px]">
                  <Flag className="w-3.5 h-3.5" aria-hidden="true" /> Report<span className="sr-only"> the comment by {c.name}</span>
                </button>
              )}
              {c.replies.length > 0 && (
                <ul className="list-none p-0 mt-3 ml-4 sm:ml-6 pl-4 border-l-2 border-teal-100 space-y-4">
                  {c.replies.map((r) => (
                    <li key={r.id}>
                      <p className="text-sm flex flex-wrap items-center gap-x-2 gap-y-1">
                        <b className="text-slate-900">{r.name}</b>
                        <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 border border-teal-100 px-1.5 py-0.5 text-[11px] font-bold text-brand-teal-ink"><BadgeCheck className="w-3 h-3" aria-hidden="true" />{REPLY_ROLE_LABEL[r.role] ?? "Author"}</span>
                        <span className="text-slate-500">· <time dateTime={r.createdAt}>{when(r.createdAt)}</time></span>
                      </p>
                      <p className="text-base text-slate-800 leading-relaxed whitespace-pre-line break-words mt-1">{r.body}</p>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
