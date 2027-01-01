"use client";

import { useState } from "react";
import { Languages, Sparkles } from "lucide-react";
import { toast } from "sonner";
import ArticleBody from "@/components/health-wiki/ArticleBody";
import { contributorApi } from "@/lib/contributor/client";
import { messageOf } from "@/lib/contributor/hooks";
import type { HindiVersion } from "@/lib/contributor/types";
import { cn } from "@/lib/utils";
import RichTextEditor from "./RichTextEditor";
import { Banner, Chip, card, input, primaryBtn, secondaryBtn } from "./ui";

const STATUS: Record<HindiVersion["status"], string> = { NONE: "Not started", DRAFT: "Draft", IN_REVIEW: "With the reviewing doctor", PUBLISHED: "Live" };

/**
 * The Hindi version of a live article. Its writers start from a machine draft or a blank page, read it against the English and
 * correct it; nothing reaches readers until a person publishes it (or, for a medical article, its reviewing doctor approves it).
 * The reviewing doctor sees the same two columns, read only, with Approve and Send back.
 */
export default function HindiVersionEditor({ initial }: { initial: HindiVersion }) {
  const [v, setV] = useState(initial);
  const [title, setTitle] = useState(initial.hindi?.title ?? "");
  const [description, setDescription] = useState(initial.hindi?.description ?? "");
  const [content, setContent] = useState(initial.hindi?.content ?? "");
  // The editor reads its text once; a new machine draft needs a fresh one.
  const [editorKey, setEditorKey] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<"" | "draft" | "save" | "submit" | "review">("");
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const take = (next: HindiVersion, resetEditor: boolean) => {
    setV(next);
    setTitle(next.hindi?.title ?? "");
    setDescription(next.hindi?.description ?? "");
    setContent(next.hindi?.content ?? "");
    setDirty(false);
    if (resetEditor) setEditorKey((k) => k + 1);
  };
  const run = async (what: typeof busy, work: () => Promise<HindiVersion>, done: string, resetEditor = false) => {
    setBusy(what);
    setError("");
    try {
      take(await work(), resetEditor);
      toast.success(done);
      return true;
    } catch (e) {
      setError(messageOf(e));
      return false;
    } finally {
      setBusy("");
    }
  };

  const machineDraft = (replace: boolean) => {
    setConfirmReplace(false);
    void run("draft", () => contributorApi.draftHindi(v.slug, replace), "The draft is ready. Read it against the English and correct it before publishing.", true);
  };
  const save = () => {
    if (!title.trim()) return setError("Give the Hindi version a title.");
    return run("save", () => contributorApi.saveHindi(v.slug, { title, description: description.trim() || null, content }), "Saved.");
  };
  const submit = async () => {
    if (dirty && !(await save())) return;
    await run("submit", () => contributorApi.submitHindi(v.slug), v.publishesDirectly ? "The Hindi version is live." : "Sent to the reviewing doctor.");
  };
  const review = (approve: boolean) => {
    if (!approve && note.trim().length < 3) return setError("Say what needs to change.");
    void run("review", () => contributorApi.reviewHindi(v.slug, approve, approve ? undefined : note.trim()), approve ? "Approved. The Hindi version is live." : "Sent back to the writer.");
  };

  const hasText = content.trim().length > 0;
  const working = busy !== "";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone={v.status === "PUBLISHED" ? "green" : v.status === "IN_REVIEW" ? "amber" : "slate"}>{STATUS[v.status]}</Chip>
        {v.live && v.status !== "PUBLISHED" && <Chip tone="green">An earlier version is live</Chip>}
        {v.outOfDate && <Chip tone="amber">Out of date</Chip>}
      </div>

      {v.outOfDate && <Banner tone="warn">The English article has changed since the live Hindi version was checked. Readers see a note saying so. Update the Hindi and publish it again.</Banner>}
      {v.reviewerNote && (
        <Banner tone="warn">{v.reviewerNote.startsWith("Taken down by") ? v.reviewerNote : <><b>{v.reviewerName ?? "The reviewing doctor"} asked for changes:</b> {v.reviewerNote}</>}</Banner>
      )}
      {v.status === "IN_REVIEW" && !v.canReview && <Banner tone="info">The Hindi version is with {v.reviewerName ?? "the reviewing doctor"}. It can be changed once they have answered.</Banner>}
      {v.machineDrafted && v.canEdit && v.status === "DRAFT" && (
        <Banner tone="info">This text started as an automatic translation. Please read every line against the English, above all medicine names, doses and numbers, before it goes to readers.</Banner>
      )}
      {error && <Banner tone="warn">{error}</Banner>}

      {v.canEdit && (
        <div className={cn(card, "p-4 flex flex-wrap items-center gap-3")}>
          <Sparkles className="w-5 h-5 text-brand-teal shrink-0" aria-hidden="true" />
          <p className="text-sm text-slate-700 flex-1 min-w-[14rem]">{hasText ? "Start again from a fresh automatic draft of the English as it is now." : "Start from an automatic draft, then correct it. Or type the Hindi yourself below."}</p>
          {confirmReplace ? (
            <span className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold text-slate-900">This replaces the Hindi text below.</span>
              <button type="button" className={cn(primaryBtn, "!px-3 !py-2")} disabled={working} onClick={() => machineDraft(true)}>Replace it</button>
              <button type="button" className={cn(secondaryBtn, "!px-3 !py-2")} onClick={() => setConfirmReplace(false)}>Keep my text</button>
            </span>
          ) : (
            <button type="button" className={cn(secondaryBtn, "!px-4 !py-2")} disabled={working} onClick={() => (hasText ? setConfirmReplace(true) : machineDraft(false))}>
              {busy === "draft" ? "Translating… this can take a minute" : hasText ? "Make a new draft" : "Make a Hindi draft"}
            </button>
          )}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-2 items-start">
        <section className={cn(card, "p-5 min-w-0")} aria-labelledby="hv-en" lang="en-IN">
          <h2 id="hv-en" className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-3">English (as published)</h2>
          <p className="font-display text-xl font-extrabold text-slate-900 leading-snug">{v.english.title}</p>
          {v.english.description && <p className="text-sm text-slate-600 mt-2">{v.english.description}</p>}
          <div className="mt-4 border-t border-slate-100 pt-4"><ArticleBody markdown={v.english.content} referenceCount={0} /></div>
        </section>

        <section className={cn(card, "p-5 min-w-0")} aria-labelledby="hv-hi">
          <h2 id="hv-hi" className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-3 flex items-center gap-2"><Languages className="w-4 h-4" aria-hidden="true" /> हिन्दी (Hindi)</h2>
          {v.canEdit ? (
            <div className="space-y-4" lang="hi-IN">
              <div>
                <label htmlFor="hv-title" className="block text-sm font-bold text-slate-900 mb-1" lang="en-IN">Title in Hindi</label>
                <input id="hv-title" className={input} value={title} maxLength={300} onChange={(e) => { setTitle(e.target.value); setDirty(true); }} />
              </div>
              <div>
                <label htmlFor="hv-desc" className="block text-sm font-bold text-slate-900 mb-1" lang="en-IN">Short summary in Hindi <span className="font-normal text-slate-500">(optional)</span></label>
                <textarea id="hv-desc" className={input} rows={3} value={description} maxLength={1000} onChange={(e) => { setDescription(e.target.value); setDirty(true); }} />
              </div>
              <div>
                <p id="hv-body" className="block text-sm font-bold text-slate-900 mb-1" lang="en-IN">Article in Hindi</p>
                <RichTextEditor key={editorKey} initialMarkdown={content} labelledBy="hv-body" disabled={working} onChange={(md) => { setContent(md); setDirty(true); }} />
              </div>
            </div>
          ) : v.hindi ? (
            <div lang="hi-IN">
              <p className="font-display text-xl font-extrabold text-slate-900 leading-snug">{v.hindi.title}</p>
              {v.hindi.description && <p className="text-sm text-slate-600 mt-2">{v.hindi.description}</p>}
              <div className="mt-4 border-t border-slate-100 pt-4"><ArticleBody markdown={v.hindi.content} referenceCount={0} /></div>
            </div>
          ) : (
            <p className="text-sm text-slate-600">No Hindi version has been written yet.</p>
          )}
        </section>
      </div>

      {v.canEdit && (
        <div className={cn(card, "p-4 flex flex-wrap items-center gap-3 sticky bottom-3")}>
          <p className="text-sm text-slate-600 flex-1 min-w-[14rem]">
            {v.publishesDirectly ? "When you publish, readers can switch this article to Hindi." : `When you send it, ${v.reviewerName ?? "the reviewing doctor"} checks the Hindi before readers see it.`}
            {v.live && " Until then they keep the version that is live now."}
          </p>
          <button type="button" className={secondaryBtn} disabled={working || !dirty} onClick={() => void save()}>{busy === "save" ? "Saving…" : dirty ? "Save draft" : "Saved"}</button>
          {(v.canSubmit || dirty) && (
            <button type="button" className={primaryBtn} disabled={working || !hasText || !title.trim()} onClick={() => void submit()}>
              {busy === "submit" ? "Working…" : v.publishesDirectly ? "Publish Hindi version" : "Send to the reviewing doctor"}
            </button>
          )}
        </div>
      )}

      {v.canReview && (
        <div className={cn(card, "p-5 space-y-3")}>
          <h2 className="font-display font-extrabold text-slate-900">Your review of the Hindi version</h2>
          <p className="text-sm text-slate-600">Check that the Hindi says what the English says, above all medicine names, doses and numbers. Approving puts it in front of readers.</p>
          {v.canEdit && <p className="text-sm text-slate-600">The NexEagle team wrote this Hindi version. You can also correct the text above yourself and publish it.</p>}
          <label htmlFor="hv-note" className="block text-sm font-bold text-slate-900">What needs to change <span className="font-normal text-slate-500">(only when sending it back)</span></label>
          <textarea id="hv-note" className={input} rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex flex-wrap gap-3">
            <button type="button" className={primaryBtn} disabled={working} onClick={() => review(true)}>Approve Hindi version</button>
            <button type="button" className={secondaryBtn} disabled={working} onClick={() => review(false)}>Send back</button>
          </div>
        </div>
      )}
    </div>
  );
}
