import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { easyhmsFetch } from "@/lib/api/server";
import { PATIENT_SESSION_COOKIE } from "@/lib/api/patientSession";

export const dynamic = "force-dynamic";

// POST /api/public/help-calls ("Call me back") and GET /api/public/help-calls/mine, for a signed-in patient.
async function relay(req: NextRequest, path: string[] | undefined) {
  const joined = (path ?? []).join("/");
  const ok = (req.method === "POST" && joined === "") || (req.method === "GET" && joined === "mine");
  if (!ok) return NextResponse.json({ message: "Not found." }, { status: 404 });
  const token = cookies().get(PATIENT_SESSION_COOKIE)?.value;
  if (!token) return NextResponse.json({ message: "Please verify your number on WhatsApp first." }, { status: 401 });
  const r = await easyhmsFetch(`/public/help-calls${joined ? `/${joined}` : ""}`, {
    method: req.method,
    body: req.method === "POST" ? await req.text() : undefined,
    headers: { Authorization: `Bearer ${token}` },
  });
  if (r.notConfigured) return NextResponse.json({ message: "Not available right now." }, { status: 503 });
  return NextResponse.json(r.data ?? {}, { status: r.status || 502 });
}

export const GET = (req: NextRequest, { params }: { params: { path?: string[] } }) => relay(req, params.path);
export const POST = (req: NextRequest, { params }: { params: { path?: string[] } }) => relay(req, params.path);
