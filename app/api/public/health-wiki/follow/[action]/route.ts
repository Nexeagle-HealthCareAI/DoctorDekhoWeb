import { NextRequest, NextResponse } from "next/server";
import { easyhmsFetch } from "@/lib/api/server";

export const dynamic = "force-dynamic";

// POST /api/public/health-wiki/follow/confirm { token } -> {EASYHMS}/public/health-wiki/follow/confirm
// POST /api/public/health-wiki/follow/stop    { token } -> {EASYHMS}/public/health-wiki/follow/stop
// The links in follower emails. They are POSTs made by a button on the page, never by opening the link, so that a mail program
// that opens links to check them neither confirms nor unsubscribes anyone.

const ACTIONS = new Set(["confirm", "stop"]);

export async function POST(req: NextRequest, { params }: { params: { action: string } }) {
  if (!ACTIONS.has(params.action)) return NextResponse.json({ message: "Not found." }, { status: 404 });
  let token = "";
  try { const b = await req.json(); token = typeof b?.token === "string" ? b.token.trim() : ""; } catch { /* handled below */ }
  if (!/^[0-9a-f]{32}\.[0-9a-f]{40}$/i.test(token)) return NextResponse.json({ message: "This link is not valid. Open the link from the email again." }, { status: 400 });

  const r = await easyhmsFetch<{ message?: string; writerName?: string | null }>(`/public/health-wiki/follow/${params.action}`, { method: "POST", body: JSON.stringify({ token }) });
  if (r.notConfigured) return NextResponse.json({ message: params.action === "stop" ? "You will get no more of these emails." : "You are following this writer.", writerName: null, preview: true });
  if (r.status === 0) return NextResponse.json({ message: "Could not reach the server. Please try again." }, { status: 502 });
  return NextResponse.json({ message: r.data?.message ?? (r.ok ? "Done." : "Something went wrong. Please try again."), writerName: r.data?.writerName ?? null }, { status: r.status });
}
