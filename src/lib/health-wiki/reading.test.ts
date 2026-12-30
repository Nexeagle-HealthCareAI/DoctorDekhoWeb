import { describe, expect, it } from "vitest";
import { countWords, readingLabel, readingMinutes } from "./reading";

describe("countWords", () => {
  it("counts the words a reader reads, not the marks", () => {
    expect(countWords("## Know your numbers\n\n**Blood pressure** is *two* numbers.")).toBe(8);
  });
  it("does not count pictures, link addresses or code", () => {
    expect(countWords("See ![chart](https://x.example/a.png) and [the guide](https://x.example/guide).\n\n```\nlet a = 1;\n```")).toBe(4);
  });
  it("counts Hindi words", () => {
    expect(countWords("बुखार और कमज़ोरी")).toBe(3);
  });
  it("is 0 for an empty article", () => {
    expect(countWords("  \n")).toBe(0);
  });
});

describe("readingMinutes", () => {
  it("is 0 with no words and at least 1 with some", () => {
    expect(readingMinutes("")).toBe(0);
    expect(readingMinutes("Short note.")).toBe(1);
    expect(readingLabel("")).toBe("");
    expect(readingLabel("Short note.")).toBe("1 minute read");
  });
  it("uses about 200 words a minute", () => {
    expect(readingMinutes(Array(600).fill("word").join(" "))).toBe(3);
  });
});
