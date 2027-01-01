import { NextRequest, NextResponse } from "next/server";
import { easyhmsFetch } from "@/lib/api/server";

export const dynamic = "force-dynamic";

// POST /api/public/health-wiki/follow/confirm { token } -> {EASYHMS}/public/health-wiki/follow/confirm
// POST /api/public/health-wiki/follow/stop    { token } -> {EASYHMS}/public/health-wiki/follow/stop
// The links in follower emails. They are POSTs made by a button on the page, never by opening the link, so that a mail program
// that opens links to check them neither confirms nor unsubscribes anyone.
// POST /api/public/health-wiki/follow/stop?t=<token> with the body "List-Unsubscribe=One-Click" is the mail program's own
// unsubscribe button (the List-Unsubscribe header of each follower email).

const ACTIONS = new Set(["confirm", "stop"]);

export async function POST(req: NextRequest, { params }: { params: { action: string } }) {
  if (!ACTIONS.has(params.action)) return NextResponse.json({ message: "Not found." }, { status: 404 });
  let token = "";
  const raw = await req.text().catch(() => "");
  try { const b = JSON.parse(raw); token = typeof b?.token === "string" ? b.token.trim() : ""; } catch { /* not JSON: see below */ }
  // One-click unsubscribe (RFC 8058): a mail program posts exactly "List-Unsubscribe=One-Click" to the address in the email's
  // List-Unsubscribe header, which carries the token as ?t=. Only for stopping, and only for that body: opening the address does nothing.
  if (!token && params.action === "stop" && raw.trim() === "List-Unsubscribe=One-Click") token = (req.nextUrl.searchParams.get("t") ?? "").trim();
  if (!/^[0-9a-f]{32}\.[0-9a-f]{40}$/i.test(token)) return NextResponse.json({ message: "This link is not valid. Open the link from the email again." }, { status: 400 });

  const r = await easyhmsFetch<{ message?: string; writerName?: string | null }>(`/public/health-wiki/follow/${params.action}`, { method: "POST", body: JSON.stringify({ token }) });
  if (r.notConfigured) return NextResponse.json({ message: params.action === "stop" ? "You will get no more of these emails." : "You are following this writer.", writerName: null, preview: true });
  if (r.status === 0) return NextResponse.json({ message: "Could not reach the server. Please try again." }, { status: 502 });
  return NextResponse.json({ message: r.data?.message ?? (r.ok ? "Done." : "Something went wrong. Please try again."), writerName: r.data?.writerName ?? null }, { status: r.status });
}
