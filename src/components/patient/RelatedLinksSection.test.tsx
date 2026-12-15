import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import RelatedLinksSection from "./RelatedLinksSection";

describe("RelatedLinksSection", () => {
  it("shows the lead groups first as plain links, and the page in the other language", () => {
    render(
      <RelatedLinksSection
        groups={[{ title: "Urologists by town", links: [{ label: "Urologists in Purnea (Purnia)", href: "/specialties/urology/purnea-bihar" }] }]}
        hospitals={[{ label: "Example Hospital", href: "/hospitals/example-hospital" }]}
        language={{ label: "यह पेज हिंदी में देखें", href: "/hi/specialties/urology", lang: "hi" }}
      />,
    );
    const headings = screen.getAllByRole("heading").map((h) => h.textContent);
    expect(headings).toEqual(["Urologists by town", "Hospitals"]);
    expect(screen.getByRole("link", { name: "Urologists in Purnea (Purnia)" }).getAttribute("href")).toBe("/specialties/urology/purnea-bihar");
    const hindi = screen.getByRole("link", { name: "यह पेज हिंदी में देखें" });
    expect(hindi.getAttribute("href")).toBe("/hi/specialties/urology");
    expect(hindi.getAttribute("hreflang")).toBe("hi");
  });

  it("renders nothing with no links and no other language", () => {
    const { container } = render(<RelatedLinksSection groups={[{ title: "Empty", links: [] }]} />);
    expect(container.innerHTML).toBe("");
  });
});
