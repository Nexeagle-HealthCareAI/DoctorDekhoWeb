import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { easyhmsFetch } from "@/lib/api/server";
import { PATIENT_SESSION_COOKIE } from "@/lib/api/patientSession";

export const dynamic = "force-dynamic";

// /api/public/unclaimed/...  →  {EASYHMS}/public/unclaimed/... for the browser: requests (signed-in patient), the patient's answer links
// from WhatsApp, a request by phone (signed out), the clinic's link, leads, reports and claiming a profile. Only these routes pass; the patient's token is read from the httpOnly cookie
// and never reaches the browser.
const ALLOWED: [string, RegExp][] = [
  ["GET", /^doctors\/[0-9a-f-]{36}\/alternatives$/i],
  ["GET", /^requests\/mine$/],
  ["GET", /^answers\/[A-Za-z0-9_.-]{10,80}$/],
  ["GET", /^clinic-link\/[A-Za-z0-9_-]{10,80}$/],
  ["POST", /^requests$/],
  // A request with a name and mobile number but no WhatsApp code: the team calls the patient before the clinic.
  ["POST", /^requests\/by-phone$/],
  ["POST", /^leads$/],
  ["POST", /^doctors\/[0-9a-f-]{36}\/report$/i],
  ["POST", /^answers\/[A-Za-z0-9_.-]{10,80}$/],
  ["POST", /^clinic-link\/[A-Za-z0-9_-]{10,80}\/(answer|stop)$/],
  ["POST", /^doctors\/[0-9a-f-]{36}\/claim$/i],
  ["POST", /^claims\/[0-9a-f-]{36}\/(verify|resend)$/i],
  ["PATCH", /^requests\/[0-9a-f-]{36}\/cancel$/i],
];

async function relay(req: NextRequest, path: string[]) {
  const joined = path.join("/");
  if (!ALLOWED.some(([m, re]) => m === req.method && re.test(joined))) return NextResponse.json({ message: "Not found." }, { status: 404 });
  const token = cookies().get(PATIENT_SESSION_COOKIE)?.value;
  const needsLogin = joined === "requests" || joined === "requests/mine" || joined.endsWith("/cancel");
  if (needsLogin && !token) return NextResponse.json({ message: "Please verify your number on WhatsApp first." }, { status: 401 });
  const body = req.method === "GET" ? undefined : await req.text();
  const r = await easyhmsFetch(`/public/unclaimed/${joined}`, {
    method: req.method,
    body: body || (req.method === "GET" ? undefined : "{}"),
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (r.notConfigured) return NextResponse.json({ message: "Not available right now." }, { status: 503 });
  return NextResponse.json(r.data ?? {}, { status: r.status || 502 });
}

export const GET = (req: NextRequest, { params }: { params: { path: string[] } }) => relay(req, params.path);
export const POST = (req: NextRequest, { params }: { params: { path: string[] } }) => relay(req, params.path);
export const PATCH = (req: NextRequest, { params }: { params: { path: string[] } }) => relay(req, params.path);
