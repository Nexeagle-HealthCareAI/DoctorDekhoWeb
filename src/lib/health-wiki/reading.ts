// Word count and reading time for an article's markdown. Used by the writing page (so the writer sees the length as they type)
// and by the public article page (so the reader sees how long it takes).

/** Markdown as plain words: pictures and link addresses are not read, and marks such as # * _ > are not words. */
function plainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[#>*_`~|-]+/g, " ");
}

// A word is any run without spaces that holds something other than punctuation (so "numbers." counts and a lone dash does not).
// Written without Unicode classes, so Hindi and Bengali words count without needing a newer JavaScript target.
const ONLY_PUNCTUATION = /^[!-\/:-@\[-`{-~\u2013\u2014\u2018\u2019\u201c\u201d\u2026\u0964]+$/;

export function countWords(markdown: string): number {
  return plainText(markdown).split(/\s+/).filter((w) => w && !ONLY_PUNCTUATION.test(w)).length;
}

/** Whole minutes at about 200 words a minute, never less than 1 for an article that has words. 0 for an empty one. */
export function readingMinutes(markdown: string): number {
  const words = countWords(markdown);
  return words === 0 ? 0 : Math.max(1, Math.round(words / 200));
}

/** "3 minute read", or an empty string when there is nothing to read yet. */
export function readingLabel(markdown: string): string {
  const m = readingMinutes(markdown);
  return m === 0 ? "" : `${m} minute read`;
}
