import { describe, expect, it } from "vitest";
import { ImportProblem, readImportFile, withoutPictures } from "./importFile";

const file = (name: string, text: string) => new File([text], name);

describe("readImportFile", () => {
  it("reads a Markdown or text file as it is", async () => {
    expect(await readImportFile(file("notes.md", "## Heading\r\n\r\nText.\r\n"))).toEqual({ kind: "markdown", content: "## Heading\n\nText.", droppedPictures: 0 });
    expect((await readImportFile(file("NOTES.TXT", "Plain."))).content).toBe("Plain.");
  });

  it("says what to do with a file it cannot read", async () => {
    await expect(readImportFile(file("old.doc", "x"))).rejects.toThrow(/save it as \.docx/);
    await expect(readImportFile(file("scan.pdf", "x"))).rejects.toBeInstanceOf(ImportProblem);
    await expect(readImportFile(file("empty.md", "  "))).rejects.toThrow(/empty/);
  });
});

describe("withoutPictures", () => {
  it("removes pictures and counts them", () => {
    expect(withoutPictures('<p>A</p><p><img src="data:image/png;base64,AAAA" alt="x"></p><p>B <IMG src="x"></p>')).toEqual({ html: "<p>A</p><p>B </p>", dropped: 2 });
  });
});
