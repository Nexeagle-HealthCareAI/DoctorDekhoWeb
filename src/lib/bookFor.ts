"use client";

// "Book for Sunita" on the Family page: which saved person the next booking is for. Kept for this browser tab only, and
// only the member's id and first name; the rest is read from the account when the form opens.

export interface BookFor { id: string; name: string }
const KEY = "dd_book_for";

export function getBookFor(): BookFor | null {
  try {
    const v = JSON.parse(window.sessionStorage.getItem(KEY) ?? "null") as BookFor | null;
    return v && typeof v.id === "string" && typeof v.name === "string" ? v : null;
  } catch {
    return null;
  }
}

export function setBookFor(v: BookFor | null) {
  try {
    if (v) window.sessionStorage.setItem(KEY, JSON.stringify(v));
    else window.sessionStorage.removeItem(KEY);
  } catch {
    /* storage unavailable: the person is chosen in the form instead */
  }
}
