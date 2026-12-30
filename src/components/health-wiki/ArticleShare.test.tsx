import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ArticleShare, { shareLinks } from "./ArticleShare";

describe("ArticleShare", () => {
  it("builds each app's share address with the title and the article's own address", () => {
    const l = shareLinks("Kidney stones & you", "https://doctordekho.nexeagle.com/health/conditions/kidney-stones");
    expect(l.whatsapp).toBe("https://wa.me/?text=Kidney%20stones%20%26%20you%0Ahttps%3A%2F%2Fdoctordekho.nexeagle.com%2Fhealth%2Fconditions%2Fkidney-stones");
    expect(l.linkedin).toContain("url=https%3A%2F%2Fdoctordekho.nexeagle.com%2Fhealth%2Fconditions%2Fkidney-stones");
    expect(l.x).toContain("text=Kidney%20stones%20%26%20you");
  });

  it("offers WhatsApp, LinkedIn, X and Copy link, and says when the link is copied", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    render(<ArticleShare path="/health/conditions/kidney-stones" title="Kidney stones" />);
    for (const name of ["WhatsApp", "LinkedIn", "X"]) expect(screen.getByRole("link", { name })).toHaveAttribute("target", "_blank");
    await user.click(screen.getByRole("button", { name: "Copy link" }));
    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/\/health\/conditions\/kidney-stones$/));
    expect(await screen.findByText("Link copied")).toBeInTheDocument();
  });
});
