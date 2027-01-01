import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const flag = vi.hoisted(() => ({ on: true }));
vi.mock("@/lib/contributor/session", () => ({ get CONTRIBUTOR_ENABLED() { return flag.on; } }));

import JoinCallout from "./JoinCallout";

describe("JoinCallout", () => {
  it("offers the join link", () => {
    flag.on = true;
    render(<JoinCallout />);
    expect(screen.getByRole("link", { name: "Join as a contributor" })).toHaveAttribute("href", "/contribute/join");
    expect(screen.getByRole("heading", { name: "Write for the Health Wiki" })).toBeInTheDocument();
  });

  it("shows nothing while the contributor area is switched off", () => {
    flag.on = false;
    const { container } = render(<JoinCallout />);
    expect(container).toBeEmptyDOMElement();
  });
});
