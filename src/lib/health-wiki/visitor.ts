import { randomUUID } from "crypto";
import type { NextRequest, NextResponse } from "next/server";

// Server-only. The anonymous reader id: a random value in an HttpOnly cookie, the same one "Helpful" uses. It lets the backend count
// one reaction per reader and limit how often one reader comments. It is never an IP address or anything that identifies a person.

const VISITOR_COOKIE = "hw_visitor";

export function visitorOf(req: NextRequest): { key: string; isNew: boolean } {
  const existing = req.cookies.get(VISITOR_COOKIE)?.value;
  return existing && /^[0-9a-f-]{36}$/i.test(existing) ? { key: existing, isNew: false } : { key: randomUUID(), isNew: true };
}

export function withVisitor<T extends NextResponse>(res: T, v: { key: string; isNew: boolean }): T {
  if (v.isNew) res.cookies.set(VISITOR_COOKIE, v.key, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
  return res;
}
