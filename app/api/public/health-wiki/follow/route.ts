import { NextRequest, NextResponse } from "next/server";
import { easyhmsFetch } from "@/lib/api/server";

export const dynamic = "force-dynamic";

// POST /api/public/health-wiki/follow { writerId, email } -> {EASYHMS}/public/health-wiki/follow
// A reader asks for a writer's new articles by email. The backend sends a confirmation link to the address and answers the same
// whether or not the address already follows; nothing else is sent until the link is opened.

const ASKED = "Check your inbox: we have sent a link to confirm. Nothing is sent until you open it.";

export async function POST(req: NextRequest) {
  let body: { writerId?: unknown; email?: unknown } = {};
  try { body = await req.json(); } catch { /* handled below */ }
  const writerId = typeof body.writerId === "string" ? body.writerId.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  // The backend decides whether this is a writer; this only keeps odd input from being forwarded.
  if (!/^[A-Za-z0-9-]{1,64}$/.test(writerId)) return NextResponse.json({ message: "Writer not found." }, { status: 404 });
  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ message: "Enter a valid email address." }, { status: 400 });

  const r = await easyhmsFetch<{ message?: string }>("/public/health-wiki/follow", { method: "POST", body: JSON.stringify({ writerId, email }) });
  // No backend (local preview): answer as the backend would, so the page can be tried.
  if (r.notConfigured) return NextResponse.json({ message: ASKED, preview: true });
  if (r.status === 0) return NextResponse.json({ message: "Could not reach the server. Please try again." }, { status: 502 });
  return NextResponse.json({ message: r.data?.message ?? (r.ok ? ASKED : "Something went wrong. Please try again.") }, { status: r.status });
}
