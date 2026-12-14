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
