import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({ coAuthors: vi.fn(), findPeople: vi.fn(), inviteCoAuthor: vi.fn(), removeCoAuthor: vi.fn(), coAuthorInvites: vi.fn(), answerCoAuthorInvite: vi.fn() }));
vi.mock("@/lib/contributor/client", () => ({ contributorApi: api }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import CoAuthorsPanel from "./CoAuthorsPanel";
import CoAuthorInvites from "./CoAuthorInvites";

const rohan = { contributorId: "p1", name: "Rohan Mehta", line: "Engineer, Northfield" };

describe("CoAuthorsPanel", () => {
  beforeEach(() => {
    Object.values(api).forEach((f) => f.mockReset());
    api.coAuthors.mockResolvedValue([]);
    api.findPeople.mockResolvedValue([rohan]);
    api.inviteCoAuthor.mockResolvedValue([{ ...rohan, status: "INVITED" }]);
    api.removeCoAuthor.mockResolvedValue([]);
  });

  it("finds a person by name, invites them and shows them as invited", async () => {
    render(<CoAuthorsPanel slug="off-paper" panelClass="" titleClass="" />);
    const box = screen.getByLabelText("Find a contributor by name");
    await userEvent.type(box, "Ro");
    expect(api.findPeople).not.toHaveBeenCalled();
    await userEvent.type(box, "h");
    await userEvent.click(await screen.findByRole("button", { name: /Rohan Mehta/ }));
    await waitFor(() => expect(api.inviteCoAuthor).toHaveBeenCalledWith("off-paper", "p1"));
    expect(await screen.findByText("Invited")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Remove Rohan Mehta" }));
    await waitFor(() => expect(api.removeCoAuthor).toHaveBeenCalledWith("off-paper", "p1"));
  });

  it("shows why an invitation was refused", async () => {
    api.inviteCoAuthor.mockRejectedValue(new Error("Only doctors can be co-authors of a medical article."));
    render(<CoAuthorsPanel slug="heart" panelClass="" titleClass="" />);
    await userEvent.type(screen.getByLabelText("Find a contributor by name"), "Roh");
    await userEvent.click(await screen.findByRole("button", { name: /Rohan Mehta/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Only doctors");
  });
});

describe("CoAuthorInvites", () => {
  it("shows nothing when there are none, and lets the person accept one", async () => {
    api.coAuthorInvites.mockResolvedValue([]);
    const { container, unmount } = render(<CoAuthorInvites />);
    await waitFor(() => expect(api.coAuthorInvites).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
    unmount();

    api.coAuthorInvites.mockResolvedValue([{ slug: "off-paper", title: "Off paper", type: "SECTOR_UPDATE", authorName: "Asha Rao", invitedAt: "2026-12-31T00:00:00Z" }]);
    api.answerCoAuthorInvite.mockResolvedValue([]);
    render(<CoAuthorInvites />);
    expect(await screen.findByText(/Invited by Asha Rao/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Accept" }));
    await waitFor(() => expect(api.answerCoAuthorInvite).toHaveBeenCalledWith("off-paper", true));
    await waitFor(() => expect(screen.queryByText("Off paper")).toBeNull());
  });
});
