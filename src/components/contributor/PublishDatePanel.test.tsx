import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({ scheduleArticle: vi.fn() }));
vi.mock("@/lib/contributor/client", () => ({ contributorApi: api }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import PublishDatePanel, { toLocalInput } from "./PublishDatePanel";

const ahead = new Date(Date.now() + 3 * 86_400_000);
ahead.setSeconds(0, 0);
const base = { slug: "bp", scheduledFor: null, waiting: false, canSchedule: true, selfPublish: false, panelClass: "", titleClass: "" };

describe("PublishDatePanel", () => {
  beforeEach(() => api.scheduleArticle.mockReset());

  it("sets a date in the future, sent as a moment in time, and refuses one in the past", async () => {
    api.scheduleArticle.mockResolvedValue({ scheduledFor: ahead.toISOString(), waitingForDate: false, canSchedule: true });
    const onChange = vi.fn();
    render(<PublishDatePanel {...base} onChange={onChange} />);
    expect(screen.getByText(/goes live as soon as it is approved/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Choose a date" }));

    fireEvent.change(screen.getByLabelText(/Go live on/), { target: { value: "2020-01-01T09:00" } });
    await userEvent.click(screen.getByRole("button", { name: "Set date" }));
    expect(screen.getByRole("alert")).toHaveTextContent("in the future");
    expect(api.scheduleArticle).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Go live on/), { target: { value: toLocalInput(ahead.toISOString()) } });
    await userEvent.click(screen.getByRole("button", { name: "Set date" }));
    await waitFor(() => expect(api.scheduleArticle).toHaveBeenCalledWith("bp", ahead.toISOString()));
    expect(onChange).toHaveBeenCalledWith({ scheduledFor: ahead.toISOString(), waitingForDate: false, canSchedule: true });
  });

  it("offers Publish now for an approved article that is waiting for its date", async () => {
    api.scheduleArticle.mockResolvedValue({ scheduledFor: null, waitingForDate: false, canSchedule: false });
    const onChange = vi.fn();
    render(<PublishDatePanel {...base} scheduledFor={ahead.toISOString()} waiting onChange={onChange} />);
    expect(screen.getByText(/Approved\. It goes live on/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Publish now" }));
    await waitFor(() => expect(api.scheduleArticle).toHaveBeenCalledWith("bp", null));
    expect(onChange).toHaveBeenCalledWith({ scheduledFor: null, waitingForDate: false, canSchedule: false });
  });

  it("shows nothing once the article is live", () => {
    const { container } = render(<PublishDatePanel {...base} canSchedule={false} onChange={() => undefined} />);
    expect(container).toBeEmptyDOMElement();
  });
});
