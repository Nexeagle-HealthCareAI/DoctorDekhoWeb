"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, CheckCircle2, Circle, ImagePlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { ApiError, contributorApi } from "@/lib/contributor/client";
import { CONDITION_OPTIONS } from "@/lib/contributor/conditions";
import { messageOf } from "@/lib/contributor/hooks";
import { IMAGE_ACCEPT, ImageProblem, checkImageFile, prepareImage } from "@/lib/contributor/prepareImage";
import { addReference } from "@/lib/contributor/cite";
import CoAuthorsPanel from "./CoAuthorsPanel";
import ArticleComments from "./ArticleComments";
import PublishDatePanel, { formatWhen } from "./PublishDatePanel";
import { toPreviewArticle } from "@/lib/contributor/preview";
import { countWords, readingLabel } from "@/lib/health-wiki/reading";
import { MAX_TOPICS, knownTopics, topicsFor } from "@/lib/health-wiki/topics";
import { articlePath } from "@/lib/health-wiki/seo";
import { ARTICLE_KINDS, kindInfo } from "@/lib/health-wiki/kinds";
import { ARTICLE_TYPE_LABEL } from "@/lib/health-wiki/types";
import { canSelfPublish, type ArticleDraftInput, type ArticleType, type ContributorMe, type MyArticle } from "@/lib/contributor/types";
import { cn } from "@/lib/utils";
import { Banner, Field, card, input, primaryBtn, secondaryBtn } from "./ui";
import ArticlePreview from "./ArticlePreview";
import SubmitConsentDialog from "./SubmitConsentDialog";
import CoverCropDialog from "./CoverCropDialog";
import ConditionField from "./ConditionField";

// The editor needs the browser, so it is not rendered on the server.
const RichTextEditor = dynamic(() => import("./RichTextEditor"), {
  ssr: false,
  loading: () => <div className="h-72 rounded-xl border border-slate-200 bg-slate-50 animate-pulse" aria-label="Loading editor" />,
});

/** How long the writer must stop typing before the draft is saved for them. */
export const AUTOSAVE_AFTER_MS = 2500;

type Errors = Partial<Record<"title" | "content" | "cover" | "disclosure" | "references" | "form", string>>;
type SaveState = "clean" | "unsaved" | "saving" | "saved" | "failed";
type Disclose = "none" | "yes" | null;

interface Props {
  me: ContributorMe;
  /** The draft being edited; absent for a new article. */
  existing?: MyArticle;
}

const segment = (on: boolean) =>
  cn("px-4 py-2 rounded-lg text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-teal", on ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900");
const choice = (on: boolean) =>
  cn("w-full text-left px-4 py-3 rounded-xl text-sm font-semibold border transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-teal disabled:opacity-60", on ? "border-brand-teal bg-teal-50 text-brand-teal-ink" : "border-slate-200 bg-white text-slate-700 hover:border-brand-teal/50");
const panel = "bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3";
const panelTitle = "text-sm font-bold text-slate-900";

export default function ArticleForm({ me, existing }: Props) {
  const router = useRouter();
  const writer = me.role === "WRITER";
  const coverInput = useRef<HTMLInputElement>(null);
  const [coverBusy, setCoverBusy] = useState(false);
  // The picture being cropped, and the picture the current cover came from (kept so the crop can be adjusted again in this visit).
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [coverSource, setCoverSource] = useState<File | null>(null);
  const [coverOver, setCoverOver] = useState(false);
  const selfPublish = canSelfPublish(me, existing);
  // A verified doctor can keep editing their live article: the changes go live when they publish them.
  const coAuthor = existing?.myRole === "COAUTHOR";
  const locked = !!existing && existing.status !== "DRAFT" && !(selfPublish && existing.status === "PUBLISHED");

  const [type, setType] = useState<ArticleType>(existing?.type ?? (writer ? "SECTOR_UPDATE" : "MEDICAL"));
  const [title, setTitle] = useState(existing?.title ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [content, setContent] = useState(existing?.content ?? "");
  const [coverUrl, setCoverUrl] = useState<string | null>(existing?.coverImageUrl ?? null);
  const [coverAlt, setCoverAlt] = useState(existing?.coverImageAlt ?? "");
  const [condition, setCondition] = useState<string | null>(existing?.relatedConditionSlug ?? null);
  const [references, setReferences] = useState(existing?.references ?? "");
  const [topics, setTopics] = useState<string[]>(() => knownTopics(existing?.tags));
  const [kind, setKind] = useState<string>(existing?.kind ?? "");
  const [commentsOff, setCommentsOff] = useState(!!existing?.commentsOff);
  const [commentsBusy, setCommentsBusy] = useState(false);
  // The date the article goes live, when the author chose one. A new article can have one as soon as it is saved.
  const [schedule, setSchedule] = useState({ scheduledFor: existing?.scheduledFor ?? null, waitingForDate: !!existing?.waitingForDate, canSchedule: !!existing?.canSchedule });
  // The article's web address: what is saved, whether the writer may still change it, and the new one being typed.
  const [slug, setSlug] = useState<string | null>(existing?.slug ?? null);
  const [canChangeSlug, setCanChangeSlug] = useState(existing?.canChangeSlug ?? !existing);
  const [slugDraft, setSlugDraft] = useState<string | null>(null);
  const [slugError, setSlugError] = useState("");
  const [slugBusy, setSlugBusy] = useState(false);
  const [disclosure, setDisclosure] = useState(existing?.disclosure ?? "");
  // The answer to "anything to disclose?". A saved disclosure is a yes; otherwise it has not been answered in this visit.
  const [disclose, setDisclose] = useState<Disclose>(existing?.disclosure ? "yes" : null);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [view, setView] = useState<"write" | "preview">("write");
  const [device, setDevice] = useState<"computer" | "phone">("computer");
  const [saveState, setSaveState] = useState<SaveState>("clean");
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  // The writer has left the title box, so the title is whole enough to make the article's address from.
  const [titleDone, setTitleDone] = useState(!!existing);

  const medical = type === "MEDICAL";
  // A filled-in profile the team has not rejected may send an article for review; the reviewer decides whether it goes live.
  const canSubmit = me.status !== "REJECTED" && me.status !== "INVITED";

  const draft: ArticleDraftInput = useMemo(() => ({
    type, title: title.trim(), description: description.trim(), content,
    coverImageUrl: coverUrl, coverImageAlt: coverUrl ? coverAlt.trim() || null : null,
    relatedConditionSlug: medical ? condition : null, disclosure: disclose === "yes" ? disclosure.trim() || null : null, references: references.trim() || null, tags: topics, kind: medical ? "" : kind,
  }), [type, title, description, content, coverUrl, coverAlt, medical, condition, disclose, disclosure, references, topics, kind]);
  const snapshot = useMemo(() => JSON.stringify(draft), [draft]);

  // What the save reads: always the newest text, whenever the save actually runs.
  const latest = useRef({ draft, snapshot });
  latest.current = { draft, snapshot };
  const slugRef = useRef<string | null>(existing?.slug ?? null);
  const savedSnapshot = useRef(snapshot);
  // Nothing is saved for the writer until they have typed, pasted or picked something: the editor tidies the text once when it opens,
  // and that alone must not save (on a live article it would start a change nobody made).
  const touched = useRef(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  // The version this page holds. Sent with every save, so a save on top of text someone else has changed is refused.
  const seenUpdatedAt = useRef<string | null>(existing?.updatedAt ?? null);
  // Someone else (a co-author, or this writer in another tab) saved a newer version: saving stops until the page is reloaded.
  const [conflict, setConflict] = useState(false);
  const conflictRef = useRef(false);

  /** Saves the newest text, one save at a time. Resolves to the article's address. Rejects with the server's reason. */
  const saveNow = useCallback((): Promise<string> => {
    const run = async (): Promise<string> => {
      const { draft: d, snapshot: snap } = latest.current;
      if (slugRef.current && snap === savedSnapshot.current) return slugRef.current;
      setSaveState("saving");
      if (conflictRef.current) throw new ApiError(409, "This article was changed somewhere else. Reload the page to see the latest version.");
      let saved: MyArticle;
      try {
        saved = slugRef.current
          ? await contributorApi.updateArticle(slugRef.current, seenUpdatedAt.current ? { ...d, ifUpdatedAt: seenUpdatedAt.current } : d)
          : await contributorApi.createArticle(d);
      } catch (e) {
        if (e instanceof ApiError && e.status === 409 && /changed somewhere else/i.test(e.message)) { conflictRef.current = true; setConflict(true); }
        throw e;
      }
      seenUpdatedAt.current = saved.updatedAt ?? null;
      setCanChangeSlug(saved.canChangeSlug ?? false);
      setSchedule((s) => (s.canSchedule === !!saved.canSchedule ? s : { ...s, canSchedule: !!saved.canSchedule }));
      if (!slugRef.current) {
        slugRef.current = saved.slug;
        setSlug(saved.slug);
        // The page now has the draft's own address, so a reload opens this draft. The editor is not reloaded.
        if (typeof window !== "undefined") window.history.replaceState(null, "", `/contribute/write/${saved.slug}`);
      }
      savedSnapshot.current = snap;
      setSavedAt(new Date());
      setSaveState(latest.current.snapshot === snap ? "saved" : "unsaved");
      return saved.slug;
    };
    const next = queue.current.catch(() => undefined).then(run);
    queue.current = next;
    return next;
  }, []);

  // Save by itself a moment after the writer stops. A new article is first saved once it has a finished title (the writer has moved on
  // from the title box, or started the text), because the article's address is made from the title at that first save.
  useEffect(() => {
    if (snapshot === savedSnapshot.current) return;
    if (!touched.current) { savedSnapshot.current = snapshot; return; }
    setSaveState((s) => (s === "saving" ? s : "unsaved"));
    if (locked || busy || conflict || !draft.title) return;
    if (!slugRef.current && !titleDone && !draft.content.trim()) return;
    const timer = setTimeout(() => {
      saveNow().catch(() => setSaveState("failed"));
    }, AUTOSAVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [snapshot, titleDone, locked, busy, conflict, draft.title, draft.content, saveNow]);

  const unsaved = saveState === "unsaved" || saveState === "saving" || saveState === "failed";
  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const validate = (submit: boolean): Errors => {
    const e: Errors = {};
    if (!title.trim()) e.title = "Add a title.";
    if (submit && !content.trim()) e.content = "Write some content before you submit.";
    if (submit && disclose === "yes" && !disclosure.trim()) e.disclosure = "Write what you are disclosing, or choose Nothing to disclose.";
    // Writing about the health sector often touches the writer's own employer or product, so the question must be answered.
    if (submit && !medical && disclose === null) e.disclosure = "Choose one: nothing to disclose, or explain.";
    // An article that explains research must name the research.
    if (submit && !medical && kind === "RESEARCH" && !references.trim()) e.references = "Add the study or paper you are explaining. Cite a source in the editor does it for you.";
    return e;
  };

  // A chosen, dropped or pasted picture opens the crop window first.
  const pickCover = (file: File | undefined) => {
    if (!file || coverBusy || locked) return;
    try {
      checkImageFile(file);
      setErrors((e) => ({ ...e, cover: undefined }));
      setCropFile(file);
    } catch (err) {
      setErrors((e) => ({ ...e, cover: err instanceof ImageProblem ? err.message : messageOf(err) }));
    }
  };
  const uploadCover = async (make: () => Promise<File>, source: File) => {
    setCoverBusy(true);
    try {
      touched.current = true;
      setCoverUrl(await contributorApi.uploadImage(await make()));
      setCoverSource(source);
      setErrors((e) => ({ ...e, cover: undefined }));
    } catch (err) {
      setErrors((e) => ({ ...e, cover: err instanceof ImageProblem ? err.message : messageOf(err) }));
    } finally {
      setCoverBusy(false);
    }
  };
  // Paste a picture (a screenshot, or one copied from another page) while the cover area is in focus.
  const pasteCover = (e: React.ClipboardEvent) => {
    const file = Array.from(e.clipboardData.files).find((f) => f.type.startsWith("image/"));
    if (file) { e.preventDefault(); pickCover(file); }
  };
  const dropCover = (e: React.DragEvent) => {
    e.preventDefault();
    setCoverOver(false);
    pickCover(e.dataTransfer.files[0]);
  };

  const save = async (submit: boolean) => {
    const e = validate(submit);
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      touched.current = true;
      const slug = await saveNow();
      if (!submit) {
        // The writer stays in the editor: the draft is saved and they can keep writing.
        toast.success(existing?.status === "PUBLISHED" ? "Changes saved. They go live when you publish them." : "Draft saved. You can find it under My drafts.");
        return;
      }
      await contributorApi.submitArticle(slug, true);
      setSaveState("clean");
      toast.success(selfPublish ? "Published on Doctor Dekho." : medical ? "Sent for review. The team will assign a reviewing doctor." : "Sent for approval.");
      router.push(selfPublish ? "/contribute?tab=published" : "/contribute");
    } catch (err) {
      setSaveState((s) => (s === "saving" ? "failed" : s));
      setErrors({ form: messageOf(err) });
      setAsking(false);
    } finally {
      setBusy(false);
    }
  };

  // Submit for review first checks the article, then asks for the author's consent; only then is it saved and sent.
  const askToSubmit = () => {
    const e = validate(true);
    setErrors(e);
    if (Object.keys(e).length === 0) setAsking(true);
    else setView("write");
  };

  // "Cite a source" in the editor: the line joins the references, and the editor puts its number in the text.
  const referencesRef = useRef(references);
  referencesRef.current = references;
  const cite = useCallback((line: string): number => {
    const next = addReference(referencesRef.current, line);
    referencesRef.current = next.references;
    setReferences(next.references);
    return next.number;
  }, []);

  const toggleTopic = (t: string) => setTopics((now) => (now.includes(t) ? now.filter((x) => x !== t) : now.length < MAX_TOPICS ? [...now, t] : now));

  // The writer's own web address for the article. Whatever they have typed in the article is saved first, then the address changes.
  const tidySlug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "").slice(0, 80);
  const changeSlug = async () => {
    const wanted = (slugDraft ?? "").replace(/-+$/, "");
    if (!slugRef.current || slugBusy) return;
    if (!wanted) return setSlugError("Type an address, for example hospital-off-paper.");
    if (wanted === slugRef.current) return setSlugDraft(null);
    setSlugBusy(true);
    setSlugError("");
    try {
      await saveNow();
      const saved = await queue.current.catch(() => undefined).then(() => contributorApi.updateArticle(slugRef.current!, { ...latest.current.draft, newSlug: wanted }));
      seenUpdatedAt.current = saved.updatedAt ?? null;
      slugRef.current = saved.slug;
      setSlug(saved.slug);
      setCanChangeSlug(saved.canChangeSlug ?? false);
      setSlugDraft(null);
      window.history.replaceState(null, "", `/contribute/write/${saved.slug}`);
      toast.success("Web address changed.");
    } catch (err) {
      setSlugError(messageOf(err));
    } finally {
      setSlugBusy(false);
    }
  };

  const words = useMemo(() => countWords(content), [content]);
  const sources = references.split("\n").filter((l) => l.trim()).length;
  const preview = useMemo(
    () => toPreviewArticle({
      ...draft, slug: slugRef.current ?? "preview", status: existing?.status ?? "DRAFT", myRole: "AUTHOR", authorName: me.fullName, reviewerName: null,
      returnedComment: null, waitingDays: null, awaitingVerification: false, views: null, likes: null, publishedAt: existing?.publishedAt ?? null,
      updatedAt: (savedAt ?? new Date()).toISOString(),
    }, { authorAs: me }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [draft, me, view],
  );

  const checks: { label: string; done: boolean; note: string; needed: boolean }[] = [
    { label: "Title", done: !!title.trim(), note: title.trim() ? "Done" : "Needed", needed: true },
    { label: "Text", done: words > 0, note: words > 0 ? `${words.toLocaleString("en-IN")} words` : "Needed", needed: true },
    { label: "Short description", done: !!description.trim(), note: description.trim() ? "Done" : "Optional", needed: false },
    { label: "Cover image", done: !!coverUrl, note: coverUrl ? "Done" : "Optional", needed: false },
    { label: "References", done: sources > 0, note: sources > 0 ? `${sources} listed` : "Optional", needed: false },
    { label: "Disclosure", done: disclose === "none" || (disclose === "yes" && !!disclosure.trim()), note: disclose === "none" || (disclose === "yes" && !!disclosure.trim()) ? "Done" : medical ? "Optional" : "Needs an answer", needed: !medical },
  ];

  const saveLine =
    locked ? null
    : saveState === "saving" ? <><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Saving…</>
    : saveState === "saved" ? <><Check className="w-4 h-4 text-brand-teal-ink" aria-hidden="true" /> Saved{savedAt ? ` at ${savedAt.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}` : ""}</>
    : saveState === "failed" ? <><AlertTriangle className="w-4 h-4 text-amber-600" aria-hidden="true" /> Not saved. Check your connection, then choose Save draft.</>
    : saveState === "unsaved" ? (title.trim() ? "Saving in a moment…" : "Add a title and your draft will be saved for you.")
    : existing ? "All changes saved" : "Your draft is saved for you as you write.";

  return (
    <form
      className="space-y-5 max-w-7xl" noValidate
      onSubmit={(ev) => { ev.preventDefault(); void save(false); }}
      onInputCapture={() => { touched.current = true; }} onKeyDownCapture={() => { touched.current = true; }}
      onPasteCapture={() => { touched.current = true; }} onDropCapture={() => { touched.current = true; }} onClickCapture={() => { touched.current = true; }}
    >
      {existing?.returnedComment && <Banner tone="warn"><b>Changes requested:</b> {existing.returnedComment}</Banner>}
      {conflict && (
        <Banner tone="warn">
          <b>This article was changed somewhere else</b>, by a co-author or in another tab. To keep their work safe, your changes are no longer being saved.
          Copy anything you have just typed, then{" "}
          <button type="button" className="font-bold underline underline-offset-2" onClick={() => window.location.reload()}>reload the page</button> to see the latest version.
        </Banner>
      )}
      {coAuthor && <Banner tone="info">You are a co-author of this draft{existing?.authorName ? ` by ${existing.authorName}` : ""}. You can edit it; only the author can send it for review.</Banner>}
      {locked && <Banner tone="info">{schedule.waitingForDate && schedule.scheduledFor
        ? `This article is approved and goes live on ${formatWhen(schedule.scheduledFor)}. It can no longer be edited here; you can still change the date.`
        : `This article is ${existing?.status === "IN_REVIEW" ? "in review" : "published"}, so it can no longer be edited here.`}</Banner>}

      {/* Stays in view while writing: whether the draft is saved, the Write / Preview switch, and the buttons. */}
      <div className="sticky top-2 z-30 bg-white/95 backdrop-blur rounded-2xl border border-slate-200 shadow-sm px-3 py-2.5 flex flex-wrap items-center gap-3">
        <p role="status" aria-live="polite" className="flex-1 min-w-[12rem] flex items-center gap-2 text-sm text-slate-600 pl-1">{saveLine}</p>
        <div role="group" aria-label="View" className="flex bg-slate-100 rounded-xl p-1">
          <button type="button" aria-pressed={view === "write"} className={segment(view === "write")} onClick={() => setView("write")}>Write</button>
          <button type="button" aria-pressed={view === "preview"} className={segment(view === "preview")} onClick={() => setView("preview")}>Preview</button>
        </div>
        <button type="submit" disabled={busy || locked || conflict} className={secondaryBtn}>{busy && !asking ? "Saving…" : "Save draft"}</button>
        {!coAuthor && <button type="button" disabled={busy || locked || conflict || !canSubmit} onClick={askToSubmit} className={primaryBtn}>{selfPublish ? (existing?.status === "PUBLISHED" ? "Publish changes" : "Publish") : "Submit for review"}</button>}
      </div>
      {errors.form && <p role="alert" className="text-sm font-medium text-red-600">{errors.form}</p>}

      {view === "preview" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-center gap-3 text-sm text-slate-600">
            <span>This is how readers will see it.</span>
            <div role="group" aria-label="Screen size" className="flex bg-slate-200/70 rounded-xl p-1">
              <button type="button" aria-pressed={device === "computer"} className={segment(device === "computer")} onClick={() => setDevice("computer")}>Computer</button>
              <button type="button" aria-pressed={device === "phone"} className={segment(device === "phone")} onClick={() => setDevice("phone")}>Phone</button>
            </div>
          </div>
          <div className={cn("mx-auto", device === "phone" ? "max-w-[390px]" : "max-w-4xl")}><ArticlePreview article={preview} /></div>
        </div>
      )}

      {/* Kept in the page while previewing (only hidden), so the editor keeps its place and its undo history. */}
      <div className={cn("grid gap-5 items-start xl:grid-cols-[minmax(0,1fr)_21rem]", view === "preview" && "hidden")}>
        <div className={`${card} p-5 sm:p-8 lg:p-10 space-y-5 min-w-0`}>
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="af-type" className="text-sm font-bold text-slate-800">Article type</label>
            <select id="af-type" className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-900 focus:outline-none focus:border-brand-teal disabled:opacity-60" value={type} disabled={locked || writer || coAuthor} onChange={(e) => setType(e.target.value as ArticleType)}>
              {!writer && <option value="MEDICAL">{ARTICLE_TYPE_LABEL.MEDICAL}</option>}
              <option value="SECTOR_UPDATE">{ARTICLE_TYPE_LABEL.SECTOR_UPDATE}</option>
            </select>
            {!medical && (
              <>
                <label htmlFor="af-kind" className="text-sm font-bold text-slate-800 sm:ml-2">Kind</label>
                <select id="af-kind" className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-900 focus:outline-none focus:border-brand-teal disabled:opacity-60" value={kind} disabled={locked} onChange={(e) => setKind(e.target.value)}>
                  <option value="">Not chosen</option>
                  {ARTICLE_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
                </select>
              </>
            )}
            <span className="text-xs text-slate-500 basis-full sm:basis-auto">{medical ? "A guide for patients and families." : kindInfo(kind)?.hint ?? "News and trends in the health sector. No medical advice."}</span>
          </div>

          <div>
            <label htmlFor="af-title" className="sr-only">Title</label>
            <textarea
              id="af-title" rows={2} maxLength={300} value={title} disabled={locked} placeholder="Title"
              onChange={(e) => setTitle(e.target.value.replace(/\n/g, " "))} onBlur={() => setTitleDone(true)}
              className="w-full resize-none bg-transparent font-display font-extrabold text-3xl sm:text-4xl leading-tight text-slate-900 placeholder:text-slate-300 focus:outline-none disabled:opacity-60"
            />
            {errors.title && <p role="alert" className="text-xs font-medium text-red-600">{errors.title}</p>}
            <label htmlFor="af-desc" className="sr-only">Short description (optional)</label>
            <input id="af-desc" maxLength={1000} value={description} disabled={locked} onChange={(e) => setDescription(e.target.value)} placeholder="One line that says what the reader will learn (shown on the article card and in search results)"
              className="w-full bg-transparent text-lg text-slate-600 placeholder:text-slate-400 focus:outline-none py-2 disabled:opacity-60" />
          </div>

          <div className="space-y-1.5">
            <span id="af-content-label" className="sr-only">Content</span>
            <RichTextEditor initialMarkdown={existing?.content ?? ""} disabled={locked} labelledBy="af-content-label" onChange={setContent} onCite={cite} />
            {errors.content && <p role="alert" className="text-xs font-medium text-red-600">{errors.content}</p>}
          </div>

          <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600 border-t border-slate-100 pt-4" aria-label="Length">
            <span>{words.toLocaleString("en-IN")} {words === 1 ? "word" : "words"}</span>
            {words > 0 && <span>{readingLabel(content)}</span>}
          </p>
        </div>

        <aside aria-label="Article details" className="space-y-4 min-w-0">
          <section className={panel} aria-labelledby="af-checks">
            <h2 id="af-checks" className={panelTitle}>Before you {selfPublish ? "publish" : "submit"}</h2>
            <ul className="space-y-2">
              {checks.map((c) => (
                <li key={c.label} className="flex items-center gap-2.5 text-sm">
                  {c.done ? <CheckCircle2 className="w-4 h-4 text-brand-teal-ink shrink-0" aria-hidden="true" /> : <Circle className={cn("w-4 h-4 shrink-0", c.needed ? "text-amber-600" : "text-slate-300")} aria-hidden="true" />}
                  <span className="flex-1 text-slate-800">{c.label}</span>
                  <span className={cn("text-xs", !c.done && c.needed ? "font-bold text-amber-700" : "text-slate-500")}>{c.note}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className={panel} onPaste={pasteCover}>
            <span className={panelTitle}>Cover image <span className="font-normal text-slate-400">(optional)</span></span>
            <input ref={coverInput} type="file" accept={IMAGE_ACCEPT} hidden onChange={(e) => { pickCover(e.target.files?.[0]); e.target.value = ""; }} />
            {coverUrl ? (
              <div className="space-y-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={coverUrl} alt="" className="w-full aspect-video object-cover rounded-xl border border-slate-200" />
                <Field label="Alt text" htmlFor="af-alt" optional hint="Helps people who use a screen reader. Add it if you can." error={errors.cover}>
                  <input id="af-alt" className={input} maxLength={200} value={coverAlt} disabled={locked} onChange={(e) => setCoverAlt(e.target.value)} placeholder="Describe the image for screen readers" />
                </Field>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={`${secondaryBtn} !px-3 !py-2`} disabled={locked || coverBusy} onClick={() => coverInput.current?.click()}>{coverBusy ? "Uploading…" : "Replace"}</button>
                  {coverSource && <button type="button" className={`${secondaryBtn} !px-3 !py-2`} disabled={locked || coverBusy} onClick={() => setCropFile(coverSource)}>Crop and position</button>}
                  <button type="button" className={`${secondaryBtn} !px-3 !py-2`} disabled={locked} onClick={() => { setCoverUrl(null); setCoverAlt(""); setCoverSource(null); }}>Remove</button>
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button" disabled={locked || coverBusy} onClick={() => coverInput.current?.click()}
                  onDragOver={(e) => { e.preventDefault(); setCoverOver(true); }} onDragLeave={() => setCoverOver(false)} onDrop={dropCover}
                  className={`w-full border-2 border-dashed rounded-xl py-5 px-3 text-sm text-slate-600 hover:border-brand-teal hover:text-brand-teal-ink disabled:opacity-60 flex flex-col items-center gap-1 text-center ${coverOver ? "border-brand-teal bg-teal-50" : "border-slate-300"}`}
                >
                  {coverBusy ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> : <ImagePlus className="w-5 h-5" aria-hidden="true" />}
                  <b className="text-slate-800">{coverBusy ? "Getting your picture ready…" : "Add a cover image"}</b>
                  {!coverBusy && <span>Choose, drop or paste a picture. Big photos are made smaller for you. 16:9 works best.</span>}
                </button>
                {errors.cover && <p role="alert" className="text-xs font-medium text-red-600">{errors.cover}</p>}
              </>
            )}
          </section>

          <section className={panel} aria-labelledby="af-topics">
            <h2 id="af-topics" className={panelTitle}>Topics <span className="font-normal text-slate-400">(optional, up to {MAX_TOPICS})</span></h2>
            <p className="text-xs text-slate-500">Readers find your article on the page of each topic you choose.</p>
            <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto pr-1">
              {topicsFor(type).map((t) => {
                const on = topics.includes(t.slug);
                return (
                  <button key={t.slug} type="button" aria-pressed={on} disabled={locked || (!on && topics.length >= MAX_TOPICS)} onClick={() => toggleTopic(t.slug)}
                    className={cn("px-2.5 py-1 rounded-full text-xs font-semibold border transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-teal disabled:opacity-40", on ? "bg-brand-teal-ink text-white border-brand-teal-ink" : "bg-white text-slate-700 border-slate-200 hover:border-brand-teal/50")}>
                    {t.label}
                  </button>
                );
              })}
            </div>
          </section>

          {slug && (
            <section className={panel} aria-labelledby="af-address">
              <h2 id="af-address" className={panelTitle}>Web address</h2>
              {slugDraft === null ? (
                <>
                  <p className="text-xs text-slate-600 break-all">doctordekho.nexeagle.com{articlePath({ slug: "", type })}<b className="text-slate-900">{slug}</b></p>
                  {canChangeSlug && !locked && !coAuthor
                    ? <button type="button" className="text-xs font-bold text-brand-teal-ink hover:underline" onClick={() => { setSlugDraft(slug); setSlugError(""); }}>Change the address</button>
                    : <p className="text-xs text-slate-500">{existing?.publishedAt ? "It cannot change now that the article has been live, so links to it keep working." : "It can be changed while the article is a draft."}</p>}
                </>
              ) : (
                <>
                  <label htmlFor="af-slug" className="block text-xs text-slate-600">Short words joined by hyphens. It cannot change after the article goes live.</label>
                  <input id="af-slug" className={input} value={slugDraft} maxLength={80} autoFocus spellCheck={false} onChange={(e) => setSlugDraft(tidySlug(e.target.value))}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void changeSlug(); } }} />
                  {slugError && <p role="alert" className="text-xs font-medium text-red-600">{slugError}</p>}
                  <div className="flex gap-2">
                    <button type="button" className={`${primaryBtn} !px-3 !py-2`} disabled={slugBusy} onClick={() => void changeSlug()}>{slugBusy ? "Saving…" : "Save address"}</button>
                    <button type="button" className={`${secondaryBtn} !px-3 !py-2`} disabled={slugBusy} onClick={() => setSlugDraft(null)}>Cancel</button>
                  </div>
                </>
              )}
            </section>
          )}

          {slug && existing && !coAuthor && existing.myRole === "AUTHOR" && (
            <section className={panel} aria-labelledby="af-reader-comments">
              <h2 id="af-reader-comments" className={panelTitle}>Readers&apos; comments</h2>
              <label className="flex items-start gap-3 text-sm text-slate-700 cursor-pointer">
                <input type="checkbox" className="mt-0.5 h-5 w-5 rounded border-slate-300 text-brand-teal focus:ring-brand-teal" checked={!commentsOff} disabled={commentsBusy}
                  onChange={async (e) => {
                    const off = !e.target.checked;
                    // The tick moves at once; it goes back if the change could not be saved.
                    setCommentsOff(off);
                    setCommentsBusy(true);
                    try { await contributorApi.switchReaderComments(slug, off); toast.success(off ? "Readers can no longer comment on this article." : "Readers can comment on this article."); }
                    catch (err) { setCommentsOff(!off); toast.error(messageOf(err)); }
                    finally { setCommentsBusy(false); }
                  }} />
                <span>Readers may comment on this article</span>
              </label>
              <p className="text-xs text-slate-500">Switching this off stops new comments. What readers already wrote stays on the page.</p>
            </section>
          )}

          {slug && <PublishDatePanel slug={slug} scheduledFor={schedule.scheduledFor} waiting={schedule.waitingForDate} canSchedule={schedule.canSchedule && !coAuthor} selfPublish={selfPublish} onChange={setSchedule} panelClass={panel} titleClass={panelTitle} />}

          {slug && <ArticleComments slug={slug} className={panel} titleClass={panelTitle} />}

          {slug && <CoAuthorsPanel slug={slug} disabled={locked || coAuthor} panelClass={panel} titleClass={panelTitle} />}

          {medical && (
            <section className={panel}>
              <ConditionField value={condition} options={CONDITION_OPTIONS} disabled={locked} onChange={setCondition} />
            </section>
          )}

          <section className={panel}>
            <Field label="References" htmlFor="af-refs" optional hint="One source per line, numbered in this order. Cite a source in the editor adds a line here and puts its number in the text.">
              <textarea id="af-refs" rows={4} className={input} value={references} disabled={locked} onChange={(e) => setReferences(e.target.value)} />
            </Field>
            {errors.references && <p role="alert" className="text-xs font-medium text-red-600">{errors.references}</p>}
          </section>

          <section className={panel} aria-labelledby="af-disclose">
            <h2 id="af-disclose" className={panelTitle}>Do you have anything to disclose?</h2>
            <p className="text-xs text-slate-500">Any payment, employer or product linked to this article. A disclosure shows above the text.</p>
            <div className="space-y-2">
              <button type="button" aria-pressed={disclose === "none"} disabled={locked} className={choice(disclose === "none")} onClick={() => setDisclose("none")}>Nothing to disclose</button>
              <button type="button" aria-pressed={disclose === "yes"} disabled={locked} className={choice(disclose === "yes")} onClick={() => setDisclose("yes")}>Yes, I will explain</button>
            </div>
            {disclose === "yes" && (
              <>
                <label htmlFor="af-disc" className="sr-only">Disclosure</label>
                <textarea id="af-disc" rows={2} className={input} maxLength={300} value={disclosure} disabled={locked} onChange={(e) => setDisclosure(e.target.value)} placeholder="For example: I work for the company that makes this product." />
              </>
            )}
            {errors.disclosure && <p role="alert" className="text-xs font-medium text-red-600">{errors.disclosure}</p>}
          </section>

          <Banner tone="info">
            {selfPublish
              ? "You are a verified doctor, so your article goes live as soon as you publish it. Nobody reviews it first, and every change is kept in its history. The NexEagle team can pull it back or take it down."
              : medical
              ? `After you submit, the NexEagle team assigns a reviewing doctor, who publishes it if it is right or tells you what to change. You get ${me.signsInByEmail ? "an email" : "a WhatsApp message"} either way.`
              : "After you submit, a NexEagle editor publishes it if it is right or tells you what to change. Sector updates must not give medical advice."}
          </Banner>
          {!canSubmit && !locked && (
            <Banner tone="warn">{me.status === "REJECTED" ? "Your profile was not accepted, so you cannot send articles. Contact the NexEagle team." : "Finish your profile to send articles for review."}</Banner>
          )}
          <Link href="/contribute" className="inline-flex items-center px-1 py-2 text-sm font-semibold text-slate-600 hover:text-brand-teal-ink">Back to my articles</Link>
        </aside>
      </div>

      {cropFile && (
        <CoverCropDialog
          file={cropFile}
          onCancel={() => setCropFile(null)}
          onError={(message) => { setCropFile(null); setErrors((e) => ({ ...e, cover: message })); }}
          onApply={(cover) => { const original = cropFile; setCropFile(null); void uploadCover(async () => cover, original); }}
          onSkip={() => { const original = cropFile; setCropFile(null); void uploadCover(() => prepareImage(original), original); }}
        />
      )}
      <SubmitConsentDialog open={asking} medical={medical} busy={busy} selfPublish={selfPublish} onCancel={() => setAsking(false)} onConfirm={() => void save(true)} />
    </form>
  );
}
