import { beforeEach, describe, expect, it } from "vitest";
import { NO_CONTACT_DETAILS, commentProblem } from "./readerComments";
import * as p from "./readerCommentsPreview";

describe("commentProblem", () => {
  it("lets an ordinary comment through, readings and years included", () => {
    expect(commentProblem("Ravi", "My reading was 140/90 between 2020-2025, and I take 500 mg twice a day.")).toBeNull();
  });
  it.each(["see www.pills.example", "https://x.example", "buy at cheappills . com", "mail ravi@example.org", "call 98765 43210"])("refuses a contact detail: %s", (body) => {
    expect(commentProblem("Ravi", body)).toBe(NO_CONTACT_DETAILS);
  });
  it("needs a name and some words", () => {
    expect(commentProblem("R", "Fine.")).toMatch(/name/);
    expect(commentProblem("Ravi", " ")).toMatch(/Write your comment/);
  });
});

describe("preview store", () => {
  beforeEach(() => p.resetReaderCommentsPreview());
  const articles = [{ slug: "silent-heart-attack", title: "Silent", type: "MEDICAL" }, { slug: "cholesterol-what-to-eat", title: "Cholesterol", type: "MEDICAL" }];

  it("shows a comment at once, holds one the words check stops, and never removes either", () => {
    const ok = p.addReaderComment("silent-heart-attack", "v1", "Ravi", "Very clear.");
    expect(ok.comment.held).toBe(false);
    expect(p.listReaderComments("silent-heart-attack").comments[0].body).toBe("Very clear.");
    const held = p.addReaderComment("silent-heart-attack", "v2", "Ravi", "This is a fraud.");
    expect(held.comment.held).toBe(true);
    expect(p.listReaderComments("silent-heart-attack").comments.some((c) => c.body.includes("fraud"))).toBe(false);

    p.actOnReaderComment(articles, held.comment.id, "allow", { name: "Dr. A", role: "AUTHOR" });
    expect(p.listReaderComments("silent-heart-attack").comments.some((c) => c.body.includes("fraud"))).toBe(true);
    expect(() => p.actOnReaderComment(articles, held.comment.id, "remove", { name: "Dr. A", role: "AUTHOR" })).toThrowError(expect.objectContaining({ status: 400 }));
  });

  it("slows one visitor down, counts a report once, and closes to new comments when switched off", () => {
    p.addReaderComment("silent-heart-attack", "v1", "Ravi", "First.");
    expect(() => p.addReaderComment("silent-heart-attack", "v1", "Ravi", "Second.")).toThrowError(expect.objectContaining({ status: 429 }));
    p.reportReaderComment("silent-heart-attack", "rc-1", "v9");
    p.reportReaderComment("silent-heart-attack", "rc-1", "v9");
    const list = p.readerCommentsFor(articles);
    expect(list.comments.find((c) => c.id === "rc-1")?.newReports).toBe(1);
    expect(list.comments[0].held).toBe(true);

    p.switchReaderComments("silent-heart-attack", true);
    expect(() => p.addReaderComment("silent-heart-attack", "v3", "Meena", "Too late.")).toThrowError(expect.objectContaining({ status: 403 }));
    expect(p.listReaderComments("silent-heart-attack")).toMatchObject({ open: false });
    expect(p.listReaderComments("silent-heart-attack").comments.length).toBeGreaterThan(0);
  });
});
