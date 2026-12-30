"use client";

import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import { Markdown } from "@tiptap/markdown";
import { Bold, Code2, FileUp, ImagePlus, Italic, Link2, List, ListOrdered, Loader2, Quote, Redo2, Table as TableIcon, Undo2, Video } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { contributorApi } from "@/lib/contributor/client";
import { messageOf } from "@/lib/contributor/hooks";
import { IMAGE_ACCEPT, ImageProblem, prepareImage } from "@/lib/contributor/prepareImage";
import { IMPORT_ACCEPT, ImportProblem, readImportFile } from "@/lib/contributor/importFile";
import { youtubeId } from "@/lib/health-wiki/embeds";
import { input, primaryBtn, secondaryBtn } from "./ui";

interface Props {
  /** Markdown to start from. Read once when the editor mounts. */
  initialMarkdown: string;
  disabled?: boolean;
  onChange: (markdown: string) => void;
  /** Id of the element that labels the editor. */
  labelledBy: string;
  /**
   * "Cite a source": the reference line to add to the article's references. Answers with the number it has there, which is put in the
   * text as [n]. Without it the button is not shown.
   */
  onCite?: (line: string) => number;
}

type Panel = "link" | "video" | "cite" | null;

/** Rich-text editor that saves markdown. Loaded without server rendering (it needs the browser). */
export default function RichTextEditor({ initialMarkdown, disabled, onChange, labelledBy, onCite }: Props) {
  const [panel, setPanel] = useState<Panel>(null);
  const [value, setValue] = useState("");
  const [panelError, setPanelError] = useState("");
  const [working, setWorking] = useState(false);
  // The picture just added: where it sits in the text, and the description and caption being typed for it (both optional).
  const [added, setAdded] = useState<{ pos: number; src: string } | null>(null);
  const [alt, setAlt] = useState("");
  const [caption, setCaption] = useState("");
  const [uploading, setUploading] = useState(false);
  const [importing, setImporting] = useState(false);
  // The picture handler is needed by the editor's own paste and drop handling, which is set up before the editor exists.
  const addPicture = useRef<(file: File) => void>(() => undefined);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false, autolink: false } }), Image, TableKit.configure({ table: { resizable: false } }), Markdown],
    content: initialMarkdown,
    contentType: "markdown",
    editable: !disabled,
    onUpdate: ({ editor: e }) => onChange(e.getMarkdown()),
    editorProps: {
      // A picture pasted or dropped into the text is added there, like a picture chosen with the button.
      handlePaste: (_view, event) => {
        const file = Array.from(event.clipboardData?.files ?? []).find((f) => f.type.startsWith("image/"));
        if (!file) return false;
        addPicture.current(file);
        return true;
      },
      handleDrop: (_view, event) => {
        const file = Array.from((event as DragEvent).dataTransfer?.files ?? []).find((f) => f.type.startsWith("image/"));
        if (!file) return false;
        addPicture.current(file);
        return true;
      },
      attributes: {
        role: "textbox", "aria-multiline": "true", "aria-labelledby": labelledBy,
        class: "prose prose-slate max-w-none min-h-[24rem] px-4 py-3 focus:outline-none prose-headings:font-display prose-h2:text-xl prose-h3:text-lg prose-p:text-slate-700 prose-li:text-slate-700 prose-a:text-brand-teal prose-table:my-4 prose-th:border prose-th:border-slate-300 prose-th:bg-slate-50 prose-th:px-3 prose-th:py-1.5 prose-td:border prose-td:border-slate-300 prose-td:px-3 prose-td:py-1.5 [&_th_p]:my-0 [&_td_p]:my-0 [&_.selectedCell]:bg-teal-50",
      },
    },
  });

  useEffect(() => { editor?.setEditable(!disabled); }, [editor, disabled]);

  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e?.isActive("bold") ?? false, italic: e?.isActive("italic") ?? false, bullet: e?.isActive("bulletList") ?? false,
      ordered: e?.isActive("orderedList") ?? false, quote: e?.isActive("blockquote") ?? false, code: e?.isActive("codeBlock") ?? false, link: e?.isActive("link") ?? false,
      table: e?.isActive("table") ?? false,
      block: e?.isActive("heading", { level: 2 }) ? "h2" : e?.isActive("heading", { level: 3 }) ? "h3" : "p",
      canUndo: e?.can().undo() ?? false, canRedo: e?.can().redo() ?? false,
    }),
  });

  if (!editor || !s) return <div className="h-72 rounded-xl border border-slate-200 bg-slate-50 animate-pulse" aria-label="Loading editor" />;

  const setBlock = (v: string) => {
    const c = editor.chain().focus();
    if (v === "p") c.setParagraph().run(); else c.setHeading({ level: v === "h2" ? 2 : 3 }).run();
  };
  const open = (p: Exclude<Panel, null>, start = "") => { setPanel(p); setValue(start); setPanelError(""); };
  const close = () => { setPanel(null); setPanelError(""); };

  const applyLink = () => {
    const url = value.trim();
    if (!url) editor.chain().focus().unsetLink().run();
    else if (!/^https?:\/\//i.test(url)) return setPanelError("Start the address with https://");
    else editor.chain().focus().setLink({ href: url }).run();
    close();
  };

  // A video is saved as its YouTube address alone on a line; the article page plays it there.
  const applyVideo = () => {
    const id = youtubeId(value.trim().startsWith("http") ? value.trim() : `https://${value.trim()}`);
    if (!id) return setPanelError("Paste a YouTube address, for example https://www.youtube.com/watch?v=…");
    const url = `https://www.youtube.com/watch?v=${id}`;
    editor.chain().focus().insertContent([
      { type: "paragraph", content: [{ type: "text", text: url, marks: [{ type: "link", attrs: { href: url } }] }] },
      { type: "paragraph" },
    ]).run();
    close();
    toast.success("Video added. Readers see it playing in the article; here it shows as its address.");
  };

  const applyCite = async () => {
    if (!onCite || working) return;
    const q = value.trim();
    if (!q) return setPanelError("Paste a DOI, a PubMed number or a web address.");
    setWorking(true);
    setPanelError("");
    try {
      const res = await fetch(`/api/cite?q=${encodeURIComponent(q)}`, { credentials: "same-origin" });
      const data = (await res.json().catch(() => ({}))) as { line?: string; found?: boolean; message?: string };
      if (!res.ok || !data.line) return setPanelError(data.message || "That could not be looked up. Try again.");
      const n = onCite(data.line);
      editor.chain().focus().insertContent(`[${n}]`).run();
      close();
      toast.success(data.found ? `Added as reference ${n}.` : `Added as reference ${n}. Its details were not found, so check the line under References.`);
    } catch {
      setPanelError("No connection. Check your internet and try again.");
    } finally {
      setWorking(false);
    }
  };

  // Make the picture small enough, upload it, and put it in the text at once. Describing it and giving it a caption can follow, or be skipped.
  const pickImage = async (file: File | undefined) => {
    if (!file || uploading) return;
    setUploading(true);
    try {
      const src = await contributorApi.uploadImage(await prepareImage(file));
      editor.chain().focus().setImage({ src, alt: "" }).run();
      // Where it landed (an image can take the place of an empty paragraph, so the cursor position is not it).
      let pos = -1;
      editor.state.doc.descendants((node, at) => { if (pos < 0 && node.type.name === "image" && node.attrs.src === src) pos = at; });
      if (pos >= 0) { setAdded({ pos, src }); setAlt(""); setCaption(""); }
    } catch (e) {
      toast.error(e instanceof ImageProblem ? e.message : messageOf(e));
    } finally {
      setUploading(false);
    }
  };
  addPicture.current = (file) => void pickImage(file);
  const savePicture = () => {
    if (added) {
      const node = editor.state.doc.nodeAt(added.pos);
      if (node?.type.name === "image" && node.attrs.src === added.src) {
        editor.view.dispatch(editor.state.tr.setNodeMarkup(added.pos, undefined, { ...node.attrs, alt: alt.trim(), title: caption.trim() || null }));
      }
    }
    setAdded(null);
  };

  // A Word, Markdown or text file is added after what is already written. Nothing already there is replaced.
  const importFile = async (file: File | undefined) => {
    if (!file || importing) return;
    setImporting(true);
    try {
      const got = await readImportFile(file);
      const end = editor.state.doc.content.size;
      if (got.kind === "markdown") editor.chain().focus().insertContentAt(end, got.content, { contentType: "markdown" }).run();
      else editor.chain().focus().insertContentAt(end, got.content).run();
      toast.success(got.droppedPictures > 0
        ? `Added the text from ${file.name}. Its ${got.droppedPictures === 1 ? "picture was" : `${got.droppedPictures} pictures were`} left out: add ${got.droppedPictures === 1 ? "it" : "them"} with the picture button.`
        : `Added the text from ${file.name}.`);
    } catch (e) {
      toast.error(e instanceof ImportProblem ? e.message : "That file could not be read. Try saving it again, or paste the text.");
    } finally {
      setImporting(false);
    }
  };

  const tb = (active: boolean) => cn("p-2 rounded-lg text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-teal", active && "bg-teal-50 text-brand-teal");
  const off = !!disabled;
  const sep = <span className="w-px h-6 bg-slate-200 mx-1" aria-hidden="true" />;
  const small = "px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:border-brand-teal/50 disabled:opacity-40";

  const PANELS: Record<Exclude<Panel, null>, { label: string; placeholder: string; button: string; run: () => void }> = {
    link: { label: "Link address", placeholder: "https://", button: "Apply", run: applyLink },
    video: { label: "YouTube address", placeholder: "https://www.youtube.com/watch?v=…", button: "Add video", run: applyVideo },
    cite: { label: "Cite a source: paste a DOI, a PubMed number or a web address", placeholder: "10.1056/NEJMoa2034577", button: working ? "Looking it up…" : "Add reference", run: () => void applyCite() },
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-clip focus-within:border-brand-teal focus-within:ring-2 focus-within:ring-brand-teal/20">
      <div role="toolbar" aria-label="Formatting" className="sticky top-[4.5rem] z-20 flex flex-wrap items-center gap-1 p-1.5 border-b border-slate-200 bg-slate-50">
        <select aria-label="Text style" value={s.block} disabled={off} onChange={(e) => setBlock(e.target.value)} className="text-sm rounded-lg border border-slate-200 bg-white px-2 py-1.5">
          <option value="p">Normal text</option><option value="h2">Heading</option><option value="h3">Sub-heading</option>
        </select>
        {sep}
        <button type="button" className={tb(s.bold)} title="Bold" aria-label="Bold" aria-pressed={s.bold} disabled={off} onClick={() => editor.chain().focus().toggleBold().run()}><Bold className="w-4 h-4" /></button>
        <button type="button" className={tb(s.italic)} title="Italic" aria-label="Italic" aria-pressed={s.italic} disabled={off} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic className="w-4 h-4" /></button>
        <button type="button" className={tb(s.bullet)} title="Bullet list" aria-label="Bullet list" aria-pressed={s.bullet} disabled={off} onClick={() => editor.chain().focus().toggleBulletList().run()}><List className="w-4 h-4" /></button>
        <button type="button" className={tb(s.ordered)} title="Numbered list" aria-label="Numbered list" aria-pressed={s.ordered} disabled={off} onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered className="w-4 h-4" /></button>
        <button type="button" className={tb(s.quote)} title="Quote" aria-label="Quote" aria-pressed={s.quote} disabled={off} onClick={() => editor.chain().focus().toggleBlockquote().run()}><Quote className="w-4 h-4" /></button>
        <button type="button" className={tb(s.code)} title="Code block" aria-label="Code block" aria-pressed={s.code} disabled={off} onClick={() => editor.chain().focus().toggleCodeBlock().run()}><Code2 className="w-4 h-4" /></button>
        {sep}
        <button type="button" className={tb(s.link)} title="Link" aria-label="Link" aria-pressed={s.link} disabled={off} onClick={() => open("link", (editor.getAttributes("link").href as string) || "")}><Link2 className="w-4 h-4" /></button>
        <label className={cn(tb(false), "cursor-pointer", (off || uploading) && "opacity-40 cursor-not-allowed")} title="Insert image" aria-label="Insert image">
          {uploading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <ImagePlus className="w-4 h-4" aria-hidden="true" />}
          <input type="file" accept={IMAGE_ACCEPT} hidden disabled={off || uploading} onChange={(e) => { void pickImage(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        <button type="button" className={tb(s.table)} title="Table" aria-label="Table" disabled={off || s.table} onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><TableIcon className="w-4 h-4" /></button>
        <button type="button" className={tb(panel === "video")} title="Video" aria-label="Video" disabled={off} onClick={() => open("video")}><Video className="w-4 h-4" /></button>
        {onCite && <button type="button" disabled={off} onClick={() => open("cite")} className={cn("px-3 py-1.5 rounded-lg text-sm font-bold text-brand-teal-ink hover:bg-teal-50 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-teal", panel === "cite" && "bg-teal-50")}>Cite a source</button>}
        {sep}
        <label className={cn("inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-brand-teal", (off || importing) && "opacity-40 cursor-not-allowed")} title="Add the text of a Word, Markdown or text file">
          {importing ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <FileUp className="w-4 h-4" aria-hidden="true" />} Import
          <input type="file" accept={IMPORT_ACCEPT} className="sr-only" aria-label="Import a Word, Markdown or text file" disabled={off || importing} onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {sep}
        <button type="button" className={tb(false)} title="Undo" aria-label="Undo" disabled={off || !s.canUndo} onClick={() => editor.chain().focus().undo().run()}><Undo2 className="w-4 h-4" /></button>
        <button type="button" className={tb(false)} title="Redo" aria-label="Redo" disabled={off || !s.canRedo} onClick={() => editor.chain().focus().redo().run()}><Redo2 className="w-4 h-4" /></button>
      </div>

      {panel && (
        <div className="flex flex-wrap items-end gap-3 p-3 border-b border-slate-200 bg-slate-50">
          <div className="flex-1 min-w-[12rem] space-y-1">
            <label htmlFor="rte-panel" className="block text-xs font-bold text-slate-700">{PANELS[panel].label}</label>
            <input id="rte-panel" className={input} placeholder={PANELS[panel].placeholder} value={value} autoFocus onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), PANELS[panel].run())} />
            {panel === "cite" && !panelError && <p className="text-xs text-slate-500">The reference is added to your list, and its number is put where your cursor is.</p>}
            {panelError && <p role="alert" className="text-xs font-medium text-red-600">{panelError}</p>}
          </div>
          <button type="button" className={`${primaryBtn} !py-2`} disabled={working} onClick={PANELS[panel].run}>{PANELS[panel].button}</button>
          <button type="button" className={`${secondaryBtn} !py-2`} onClick={close}>Cancel</button>
        </div>
      )}

      {s.table && !off && (
        <div role="group" aria-label="Table" className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-slate-200 bg-slate-50">
          <span className="text-xs font-bold text-slate-700 mr-1">Table</span>
          <button type="button" className={small} onClick={() => editor.chain().focus().addRowAfter().run()}>Add row</button>
          <button type="button" className={small} onClick={() => editor.chain().focus().addColumnAfter().run()}>Add column</button>
          <button type="button" className={small} onClick={() => editor.chain().focus().deleteRow().run()}>Delete row</button>
          <button type="button" className={small} onClick={() => editor.chain().focus().deleteColumn().run()}>Delete column</button>
          <button type="button" className={`${small} !text-red-700`} onClick={() => editor.chain().focus().deleteTable().run()}>Delete table</button>
        </div>
      )}

      {uploading && <p className="px-3 py-2 text-xs text-slate-600 border-b border-slate-200 bg-slate-50" role="status">Getting your picture ready…</p>}
      {added && (
        <div className="flex flex-wrap items-end gap-3 p-3 border-b border-slate-200 bg-slate-50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={added.src} alt="" className="w-16 h-16 object-cover rounded-lg border border-slate-200" />
          <div className="flex-1 min-w-[12rem] space-y-1">
            <label htmlFor="rte-caption" className="block text-xs font-bold text-slate-700">Picture added. Caption under it <span className="font-normal text-slate-400">(optional)</span></label>
            <input id="rte-caption" className={input} placeholder="What it shows, and its source" maxLength={300} value={caption} onChange={(e) => setCaption(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), savePicture())} />
          </div>
          <div className="flex-1 min-w-[12rem] space-y-1">
            <label htmlFor="rte-alt" className="block text-xs font-bold text-slate-700">Describe it for screen readers <span className="font-normal text-slate-400">(optional)</span></label>
            <input id="rte-alt" className={input} placeholder="What the picture shows" maxLength={200} value={alt} onChange={(e) => setAlt(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), savePicture())} />
          </div>
          <button type="button" className={`${primaryBtn} !py-2`} onClick={savePicture}>{alt.trim() || caption.trim() ? "Save" : "Done"}</button>
        </div>
      )}

      <EditorContent editor={editor} />
    </div>
  );
}
