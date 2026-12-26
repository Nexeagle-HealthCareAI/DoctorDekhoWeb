import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import CmsPageTextSection from "./CmsPageTextSection";

describe("Page text from the CMS on a Doctor Dekho page", () => {
  it("shows the intro and questions as plain text, with FAQ structured data", () => {
    const { container } = render(<CmsPageTextSection text={{
      path: "/specialties/urology/purnea-bihar", intro: "First paragraph.\n\n<b>Second</b> paragraph.",
      faq: [{ q: "Where can I see a urologist in Purnia?", a: "Line Bazar and nearby. </script><script>x</script>" }],
    }} />);
    expect(screen.getByText("First paragraph.")).toBeInTheDocument();
    expect(screen.getByText("<b>Second</b> paragraph.")).toBeInTheDocument();
    expect(screen.getByText("Where can I see a urologist in Purnia?")).toBeInTheDocument();
    const ld = container.querySelector('script[type="application/ld+json"]')!.innerHTML;
    expect(ld).not.toContain("</script>");
    expect(JSON.parse(ld.replace(/\\u003c/g, "<")).mainEntity[0].name).toBe("Where can I see a urologist in Purnia?");
  });

  it("shows nothing when the page has no intro or questions", () => {
    const { container } = render(<CmsPageTextSection text={{ path: "/x", title: "Only a title", faq: [] }} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("More from the CMS (sections, links, Hindi, topics)", () => {
  const text = {
    path: "/specialties/urology/purnea-bihar", faq: [],
    sections: [{ heading: "When to see a urologist", body: "Pain while passing urine.\n\nBlood in urine." }],
    links: [
      { text: "Kidney stone doctors in Purnia", path: "/conditions/kidney-stones/purnea-bihar" },
      { text: "Elsewhere", path: "https://example.com" },
      { text: "Sneaky", path: "//evil.com" },
      { text: "Script", path: "javascript:alert(1)" },
    ],
    introHi: "पूर्णिया में मूत्र रोग विशेषज्ञ।",
    about: { about: ["Urology", "Kidney stones"], alternateNames: ["पथरी का डॉक्टर"] },
  };

  it("shows sections, a Hindi intro and only links to this site", () => {
    render(<CmsPageTextSection text={text} />);
    expect(screen.getByRole("heading", { name: "When to see a urologist" })).toBeInTheDocument();
    expect(screen.getByText("Blood in urine.")).toBeInTheDocument();
    expect(screen.getByText("पूर्णिया में मूत्र रोग विशेषज्ञ।").closest("[lang]")).toHaveAttribute("lang", "hi");
    const nav = screen.getByRole("navigation", { name: "Related pages" });
    const links = Array.from(nav.querySelectorAll("a"));
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/conditions/kidney-stones/purnea-bihar"]);
  });

  it("adds the page's topics and other names as structured data", () => {
    const { container } = render(<CmsPageTextSection text={text} />);
    const blocks = Array.from(container.querySelectorAll('script[type="application/ld+json"]')).map((s) => JSON.parse(s.innerHTML.replace(/\\u003c/g, "<")));
    const page = blocks.find((b) => b["@type"] === "WebPage");
    expect(page.url).toMatch(/\/specialties\/urology\/purnea-bihar$/);
    expect(page.about.map((a: { name: string }) => a.name)).toEqual(["Urology", "Kidney stones"]);
    expect(page.alternateName).toEqual(["पथरी का डॉक्टर"]);
  });

  it("drops a Hindi intro that is not in Devanagari", () => {
    render(<CmsPageTextSection text={{ path: "/x", faq: [], introHi: "not hindi", sections: [{ heading: "H", body: "B" }] }} />);
    expect(screen.queryByText("not hindi")).not.toBeInTheDocument();
  });
});
