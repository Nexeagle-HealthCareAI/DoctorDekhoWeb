import { describe, expect, it } from "vitest";
import { htmlToMarkdown, pageFor } from "./markdown";

describe("Markdown copies", () => {
  it("has a copy only for public listing and article pages", () => {
    expect(pageFor("/index.md")).toBe("/");
    expect(pageFor("/specialties/urology/purnea-bihar.md")).toBe("/specialties/urology/purnea-bihar");
    expect(pageFor("/hi/specialties/urology/purnea-bihar.md")).toBe("/hi/specialties/urology/purnea-bihar");
    expect(pageFor("/doctors/dr-md-taquedis-noori.md")).toBe("/doctors/dr-md-taquedis-noori");
    expect(pageFor("/about.md")).toBe("/about");
    expect(pageFor("/profile.md")).toBeNull();
    expect(pageFor("/admin/users.md")).toBeNull();
    expect(pageFor("/appointments/new.md")).toBeNull();
    expect(pageFor("/specialties/../admin.md")).toBeNull();
    expect(pageFor("/specialties/urology")).toBeNull();
  });

  it("keeps the main content and drops menus, scripts and buttons", () => {
    const html = `<html><head><title>Urologists in Purnia | Doctor Dekho</title><script>x()</script></head><body>
      <nav><a href="/login">Log in</a></nav>
      <main><h1>Urologists in Purnia</h1><p>3 doctors &amp; clinics.</p>
        <ul><li><a href="/doctors/dr-a">Dr A</a> · Line Bazar</li><li>Dr B</li></ul>
        <button>Book</button><dl><dt>Where?</dt><dd>Line Bazar.</dd></dl>
        <script>track()</script></main><footer>© Doctor Dekho</footer></body></html>`;
    const { title, markdown } = htmlToMarkdown(html, "https://doctordekho.nexeagle.com");
    expect(title).toBe("Urologists in Purnia | Doctor Dekho");
    expect(markdown).toContain("# Urologists in Purnia");
    expect(markdown).toContain("3 doctors & clinics.");
    expect(markdown).toContain("- [Dr A](https://doctordekho.nexeagle.com/doctors/dr-a) · Line Bazar");
    expect(markdown).toContain("**Where?**");
    expect(markdown).not.toMatch(/Log in|Book|track|©/);
  });
});
