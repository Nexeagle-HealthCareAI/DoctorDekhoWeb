"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { clock, requestStep } from "@/lib/api/unclaimedShared";
import { cn } from "@/lib/utils";

// After sending: where the request is, refreshed every 30 seconds while the page is open (the same steps arrive on WhatsApp).

interface Mine {
  reference: string; status: string; clinicName: string;
  confirmedDate?: string | null; confirmedTime?: string | null; tokenNote?: string | null;
  suggestedDate?: string | null; suggestedTime?: string | null;
}

// The server sends a calendar day ("2026-12-02T00:00:00", no zone): read only the date part, so it is the same day everywhere.
const day = (iso?: string | null) =>
  (iso ? new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }) : "");

export default function RequestTracker({ reference, doctorName, promise }: { reference: string; doctorName: string; promise: string }) {
  const [r, setR] = useState<Mine | null>(null);

  useEffect(() => {
    let live = true;
    const load = () => fetch("/api/public/unclaimed/requests/mine").then((res) => (res.ok ? res.json() : null)).then((list) => {
      const items: Mine[] = Array.isArray(list) ? list : list?.items ?? [];
      const mine = items.find((x) => x.reference === reference);
      if (live && mine) setR(mine);
    }).catch(() => undefined);
    void load();
    const t = setInterval(load, 30_000);
    return () => { live = false; clearInterval(t); };
  }, [reference]);

  const { step, end } = requestStep(r?.status ?? "new");
  const confirmed = r?.confirmedDate ? `${day(r.confirmedDate)}${r.confirmedTime ? `, ${clock(r.confirmedTime)}` : ""}${r.tokenNote ? ` · ${r.tokenNote}` : ""}` : "";
  const steps = [
    { title: "Request sent", sub: `Reference ${reference}` },
    { title: "Asking the clinic", sub: `We confirm and message you on WhatsApp ${promise}` },
    { title: "Confirmed by the clinic", sub: confirmed },
    { title: "Your visit", sub: "A reminder the evening before, with directions" },
  ];

  return (
    <div className="rounded-3xl border border-slate-200/80 bg-white shadow-sm p-5 space-y-4" role="status" aria-label={`Request ${reference}`}>
      <span className="block text-[10px] font-bold text-brand-teal uppercase tracking-widest">Request {reference}</span>
      <h3 className="text-base font-extrabold text-slate-900">{step >= 3 && !end ? `Confirmed: see ${doctorName}` : `We’re arranging your visit to ${doctorName}`}</h3>
      <ol className="space-y-3">
        {steps.map((s, i) => {
          const n = i + 1, done = n < step || (n === step && n >= 3), now = n === step && !done;
          return (
            <li key={s.title} className="flex gap-3 items-start">
              <span className={cn("w-6 h-6 rounded-full shrink-0 grid place-items-center text-xs font-bold",
                done ? "bg-brand-teal text-white" : now ? "border-2 border-brand-teal text-brand-teal" : "border-2 border-slate-200")}>
                {done ? <Check className="w-3.5 h-3.5" /> : now ? "•" : ""}
              </span>
              <div>
                <b className={cn("text-sm", n <= step ? "text-slate-900" : "text-slate-400")}>{s.title}</b>
                {n <= step && s.sub && <p className="text-xs text-slate-500">{s.sub}</p>}
              </div>
            </li>
          );
        })}
      </ol>
      {end === "suggested" && <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">The clinic offered {day(r?.suggestedDate)}{r?.suggestedTime ? `, ${clock(r.suggestedTime)}` : ""}. Accept or choose another doctor from our WhatsApp message.</p>}
      {(end === "declined" || end === "expired") && <p className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-900">The clinic couldn’t take this request. We’ve sent you other doctors nearby on WhatsApp.</p>}
      {end === "cancelled" && <p className="text-sm text-slate-600">This request was cancelled.</p>}
      {step < 3 && !end && <p className="text-xs text-slate-500">Not confirmed yet: please don’t go until you get the confirmation.</p>}
    </div>
  );
}
