// "Import" on the writing page: the text of a Word (.docx), Markdown or plain-text file, ready to be added to the article.
// Everything is read in the browser: the file is not uploaded anywhere. Pictures inside a Word file are left out (they would arrive as
// very large inline data); the writer adds them with the picture button, which makes them small and uploads them properly.

export const IMPORT_ACCEPT = ".docx,.md,.markdown,.txt,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/markdown,text/plain";

const MAX_BYTES = 10 * 1024 * 1024;

/** A reason to show the person, in words they can act on. */
export class ImportProblem extends Error {}

export interface Imported {
  kind: "markdown" | "html";
  content: string;
  /** Pictures that were in the file and were not brought in. */
  droppedPictures: number;
}

/** Removes every picture from HTML and says how many there were. */
export function withoutPictures(html: string): { html: string; dropped: number } {
  let dropped = 0;
  const out = html.replace(/<img\b[^>]*>/gi, () => { dropped++; return ""; }).replace(/<p>\s*<\/p>/g, "");
  return { html: out, dropped };
}

const extension = (name: string) => (name.includes(".") ? name.split(".").pop()!.toLowerCase() : "");

export async function readImportFile(file: File): Promise<Imported> {
  const ext = extension(file.name);
  if (file.size > MAX_BYTES) throw new ImportProblem("That file is over 10 MB. Paste the text instead.");
  if (ext === "doc") throw new ImportProblem("Old Word files (.doc) cannot be read. Open it in Word, save it as .docx, and import that.");
  if (ext === "docx") {
    const mammoth = await import("mammoth/mammoth.browser");
    const result = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
    const { html, dropped } = withoutPictures(result.value);
    if (!html.replace(/<[^>]+>/g, "").trim()) throw new ImportProblem("No text was found in that file.");
    return { kind: "html", content: html, droppedPictures: dropped };
  }
  if (ext === "md" || ext === "markdown" || ext === "txt") {
    const text = (await file.text()).replace(/\r\n?/g, "\n").trim();
    if (!text) throw new ImportProblem("That file is empty.");
    return { kind: "markdown", content: text, droppedPictures: 0 };
  }
  throw new ImportProblem("Choose a Word (.docx), Markdown (.md) or text (.txt) file.");
}
