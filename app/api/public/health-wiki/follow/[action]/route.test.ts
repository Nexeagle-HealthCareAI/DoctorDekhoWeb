// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const upstream = vi.fn();
vi.mock("@/lib/api/server", () => ({ easyhmsFetch: (...a: unknown[]) => upstream(...a) }));

import { POST } from "./route";

const TOKEN = `${"a".repeat(32)}.${"b".repeat(40)}`;
const post = (action: string, body: string, query = "") =>
  POST(new NextRequest(`http://dd.test/api/public/health-wiki/follow/${action}${query}`, { method: "POST", body }), { params: { action } });

beforeEach(() => {
  upstream.mockReset();
  upstream.mockResolvedValue({ ok: true, status: 200, notConfigured: false, data: { message: "You will get no more of these emails.", writerName: "Asha Verma" } });
});

describe("/api/public/health-wiki/follow/{action}", () => {
  it("stops the emails when the button on the page sends the token", async () => {
    const r = await post("stop", JSON.stringify({ token: TOKEN }));
    expect(r.status).toBe(200);
    expect(upstream).toHaveBeenCalledWith("/public/health-wiki/follow/stop", expect.objectContaining({ body: JSON.stringify({ token: TOKEN }) }));
  });

  it("stops the emails on a mail program's one-click unsubscribe", async () => {
    const r = await post("stop", "List-Unsubscribe=One-Click", `?t=${TOKEN}`);
    expect(r.status).toBe(200);
    expect(upstream).toHaveBeenCalledWith("/public/health-wiki/follow/stop", expect.objectContaining({ body: JSON.stringify({ token: TOKEN }) }));
  });

  it("does nothing for the address alone, or for any other body", async () => {
    expect((await post("stop", "", `?t=${TOKEN}`)).status).toBe(400);
    expect((await post("stop", "anything=else", `?t=${TOKEN}`)).status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("never confirms a follow by one click: that takes the button on the page", async () => {
    expect((await post("confirm", "List-Unsubscribe=One-Click", `?t=${TOKEN}`)).status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
  });
});
