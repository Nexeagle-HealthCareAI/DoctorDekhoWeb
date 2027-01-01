import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "@vercel/og";
import type { NextRequest } from "next/server";
import { lookupDoctorSlug } from "@/lib/api/doctorSlugs";
import { SITE_URL } from "@/lib/site";
import { validSlug } from "@/lib/seo/doctorLinks";
import { EAGLE_PNG, EAGLE_RATIO } from "@/lib/seo/eagle";
import { kindInEnglish } from "@/lib/seo/kindInEnglish";

// GET /api/og/doctor?d={slug}: the card WhatsApp and Facebook show when a doctor's page is shared. Made from the
// doctor's record, found by the address alone, so nobody can make a card with words of their own. WhatsApp keeps a
// card for weeks: it never says a day or a time, which would soon be wrong.

export const runtime = "nodejs";

const INK = "#0e2144", TEAL = "#15796f";
const MAX_PHOTO = 8 * 1024 * 1024;
const font = (file: string) => readFile(path.join(process.cwd(), "public/fonts", file));

/** The photo as a small JPEG, whatever the upload was (the card's maker cannot read WebP); null when it cannot be had. */
async function photoOf(url: string | undefined): Promise<string | null> {
  if (!url || !/^https?:\/\//.test(url)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000), next: { revalidate: 86400 } });
    if (!res.ok || Number(res.headers.get("content-length") ?? 0) > MAX_PHOTO) return null;
    const sharp = (await import("sharp")).default;
    const jpg = await sharp(Buffer.from(await res.arrayBuffer())).rotate().resize(420, 540, { fit: "cover", position: "top" }).jpeg({ quality: 80 }).toBuffer();
    return `data:image/jpeg;base64,${jpg.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("d") ?? "";
  const found = validSlug(slug) ? await lookupDoctorSlug(slug).catch(() => null) : null;
  if (found?.kind !== "doctor") return Response.redirect(`${SITE_URL}/api/og`, 302);
  const d = found.doctor;
  const fee = d.discountedFee ?? d.fee;
  const [inter, interExt, poppins, photo] = await Promise.all([font("Inter-600.ttf"), font("Inter-600-ext.ttf"), font("Poppins-700.ttf"), photoOf(d.photo)]);
  const size = d.name.length > 24 ? 54 : d.name.length > 17 ? 64 : 76;
  const line = [d.hospitalName, fee !== undefined && `₹${fee} at the hospital`].filter(Boolean).join(". ");

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "flex-end", justifyContent: "space-between", background: "#eaf1f3", color: INK, fontFamily: "Inter, InterExt", paddingLeft: 70 }}>
        <div style={{ display: "flex", flexDirection: "column", alignSelf: "center", width: 660 }}>
          <div style={{ display: "flex", alignItems: "center", marginBottom: 34 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- drawn into the picture, not a web page */}
            <img src={EAGLE_PNG} alt="" width={74} height={Math.round(74 / EAGLE_RATIO)} />
            <div style={{ display: "flex", flexDirection: "column", marginLeft: 16 }}>
              <div style={{ display: "flex", fontFamily: "Poppins", fontSize: 32, lineHeight: 1.15 }}>Doctor<span style={{ color: TEAL, marginLeft: 8 }}>Dekho</span></div>
              <div style={{ display: "flex", fontSize: 19, color: "#4d5a70" }}>by NexEagle</div>
            </div>
          </div>
          <div style={{ display: "flex", fontFamily: "Poppins", fontSize: size, lineHeight: 1.08, letterSpacing: "-0.02em" }}>{d.name}</div>
          <div style={{ display: "flex", fontSize: 34, color: TEAL, marginTop: 16 }}>{`${kindInEnglish(d)}${d.city ? ` in ${d.city}` : ""}`}</div>
          {line && <div style={{ display: "flex", fontSize: 26, marginTop: 14, color: "#2d3a4f" }}>{line}</div>}
          <div style={{ display: "flex", alignSelf: "flex-start", marginTop: 30, background: TEAL, color: "#ffffff", borderRadius: 14, fontSize: 30, padding: "15px 30px" }}>Book on Doctor Dekho</div>
        </div>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- drawn into the picture, not a web page
          <img src={photo} alt="" width={420} height={540} style={{ borderRadius: "24px 0 0 0" }} />
        ) : (
          <div style={{ display: "flex", alignSelf: "center", alignItems: "center", justifyContent: "center", width: 300, height: 300, borderRadius: 24, marginRight: 90, background: "#ffffff", color: TEAL, fontFamily: "Poppins", fontSize: 120 }}>{d.initials}</div>
        )}
      </div>
    ),
    {
      width: 1200, height: 630,
      fonts: [{ name: "Inter", data: inter, weight: 600 }, { name: "InterExt", data: interExt, weight: 600 }, { name: "Poppins", data: poppins, weight: 700 }],
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" },
    },
  );
}
