"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Clock, IndianRupee, Info, MapPin, Navigation, Phone, Stethoscope } from "lucide-react";
import PatientTopBar from "@/components/patient/PatientTopBar";
import PatientFooter from "@/components/patient/PatientFooter";
import RequestPanel from "./RequestPanel";
import HelpCallForm from "./HelpCallForm";
import { getOrCreateSessionId, trackEvent } from "@/lib/analytics";
import { clock, directionsUrl, opdText, type PartnerAlternative, type UnclaimedDoctor } from "@/lib/api/unclaimedShared";
import { joinAddress } from "@/lib/address";

// An unclaimed doctor's page: the visit guide (when and where they sit, the clinic's number, directions), a request the team confirms
// with the clinic, one nearby partner doctor who can be booked now, and "Call me back". Never a "Book" button, rating, "Verified" or
// "Featured": those are for partner doctors only.

function lead(doctorId: string, clinicId: string, action: "call" | "directions" | "profile_view") {
  try {
    void fetch("/api/public/unclaimed/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ doctorId, clinicId, action, sessionId: getOrCreateSessionId(), source: "web" }),
      keepalive: true,
    });
  } catch { /* a lost count is fine */ }
}

const lastChecked = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-") : "not yet";

export default function UnclaimedDoctorView({ doctor, partner, partnerHref }: { doctor: UnclaimedDoctor; partner: PartnerAlternative | null; partnerHref: string | null }) {
  const primary = doctor.chambers[0];
  const [reporting, setReporting] = useState(false);

  useEffect(() => {
    trackEvent("unclaimed_profile_viewed", { metadata: { unclaimedDoctorId: doctor.id } });
    if (primary) lead(doctor.id, primary.clinic.clinicId, "profile_view");
  }, [doctor.id, primary]);

  return (
    <div className="min-h-screen bg-dd-ground pb-24">
      <PatientTopBar showBackButton={true} />
      <main className="mx-auto max-w-5xl px-4 py-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-5">
          <section className="rounded-[28px] border border-dd-line bg-white p-5">
            <div className="flex gap-4 items-start">
              <div aria-hidden="true" className="w-16 h-16 rounded-[14px] bg-dd-line text-dd-dim grid place-items-center shrink-0"><Stethoscope className="w-7 h-7" /></div>
              <div className="min-w-0">
                <h1 className="font-display text-xl font-bold text-dd-ink">{doctor.name}</h1>
                <p className="text-sm text-dd-text">{[doctor.specialty, doctor.qualifications].filter(Boolean).join(" · ")}</p>
                {doctor.experienceYears ? <p className="text-sm text-dd-dim">{doctor.experienceYears}+ years experience</p> : null}
                {doctor.ownerVerified
                  ? <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-dd-tint px-2.5 py-0.5 text-sm font-bold text-dd-teal"><BadgeCheck className="w-3.5 h-3.5" /> Claimed by the clinic</span>
                  : <span className="mt-2 inline-block rounded-full bg-dd-ground px-2.5 py-0.5 text-sm font-bold text-dd-text">Profile not yet claimed</span>}
              </div>
            </div>
            {doctor.focusAreas && <p className="mt-4 text-sm text-dd-text"><b>Commonly treats:</b> {doctor.focusAreas}</p>}
            {doctor.languages && <p className="mt-1 text-sm text-dd-text"><b>Languages:</b> {doctor.languages}</p>}
            {doctor.ownerVerified ? (
              <p className="mt-4 text-[12.5px] text-dd-dim">
                Details confirmed by the clinic · confirm fees and timings when you call ·{" "}
                <button type="button" className="font-bold underline" onClick={() => setReporting(true)}>Report a problem</button>
              </p>
            ) : (
              <div role="note" className="mt-4 flex gap-2 rounded-[14px] bg-amber-50 px-3 py-2.5 text-[12.5px] text-amber-900">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Profile not yet claimed · last checked {lastChecked(doctor.lastVerifiedAt)} · confirm fees and timings with the clinic ·{" "}
                  <Link href={`/doctors/${doctor.slug}/claim`} className="font-bold underline">Claim this profile</Link> ·{" "}
                  <button type="button" className="font-bold underline" onClick={() => setReporting(true)}>Report or remove</button>
                </span>
              </div>
            )}
            {reporting && <ReportForm doctorId={doctor.id} doctorSlugFor={doctor.slug} onClose={() => setReporting(false)} />}
          </section>

          {doctor.chambers.map((ch) => (
            <section key={ch.chamberId} className="rounded-[28px] border border-dd-line bg-white p-5 space-y-3" aria-label={`Visit guide: ${ch.clinic.name}`}>
              <span className="block text-xs font-bold text-dd-teal">Visit guide</span>
              <h2 className="font-display text-lg font-bold text-dd-ink">{ch.clinic.name}</h2>
              <p className="flex gap-2 text-sm text-dd-text"><MapPin className="w-4 h-4 mt-0.5 text-dd-dim shrink-0" />{joinAddress([ch.clinic.landmark, ch.clinic.address, ch.clinic.city])}</p>
              <p className="flex gap-2 text-sm text-dd-text"><Clock className="w-4 h-4 mt-0.5 text-dd-dim shrink-0" />
                <span>OPD {opdText(ch.days)}{ch.tokenStartTime ? ` · tokens from ${clock(ch.tokenStartTime)}` : ""}{ch.walkInMode === "call_first" ? " · call before going" : ""}</span>
              </p>
              {ch.fee != null && <p className="flex gap-2 text-sm text-dd-text"><IndianRupee className="w-4 h-4 mt-0.5 text-dd-dim shrink-0" />₹{ch.fee} (may change){ch.freeFollowUpDays ? ` · free follow-up within ${ch.freeFollowUpDays} days` : ""}</p>}
              <div className="flex gap-2 pt-1">
                {ch.clinic.receptionPhone && (
                  <a href={`tel:${ch.clinic.receptionPhone}`} onClick={() => lead(doctor.id, ch.clinic.clinicId, "call")}
                    className="flex-1 h-11 rounded-[14px] border border-dd-line font-semibold text-sm flex items-center justify-center gap-2 text-dd-ink"><Phone className="w-4 h-4" /> Call the clinic</a>
                )}
                <a href={directionsUrl(ch.clinic)} target="_blank" rel="noreferrer" onClick={() => lead(doctor.id, ch.clinic.clinicId, "directions")}
                  className="flex-1 h-11 rounded-[14px] border border-dd-line font-semibold text-sm flex items-center justify-center gap-2 text-dd-ink"><Navigation className="w-4 h-4" /> Directions</a>
              </div>
            </section>
          ))}
        </div>

        <aside className="space-y-5">
          {doctor.acceptsRequests && doctor.chambers.length > 0
            ? <RequestPanel doctorId={doctor.id} doctorName={doctor.name} chambers={doctor.chambers} />
            : <p className="rounded-[28px] border border-dd-line bg-white p-5 text-sm text-dd-text">This clinic takes patients directly. Call the clinic or just go during OPD hours.</p>}
          {partner && partnerHref && (
            <section className="rounded-[28px] border border-dd-line bg-dd-tint p-5 space-y-2" aria-label="Book now instead">
              <span className="block text-xs font-bold text-dd-teal">Book instantly instead</span>
              <p className="text-sm text-dd-text"><b>{partner.name}</b>, {partner.specialty} at {partner.hospitalName}, {partner.city}</p>
              <Link href={partnerHref} className="inline-flex h-10 items-center rounded-[14px] bg-dd-teal px-4 text-sm font-bold text-white">Book Appointment</Link>
            </section>
          )}
          <HelpCallForm town={primary?.clinic.city} fromPage="doctor_page" />
        </aside>
      </main>
      <p className="pb-6 text-center text-[13px] text-dd-dim">
        Are you {doctor.name} or their clinic?{" "}
        <Link href={`/doctors/${doctor.slug}/share`} rel="nofollow" className="font-semibold text-dd-teal hover:underline">Add this page to your Google listing and website</Link>
      </p>
      <PatientFooter />
    </div>
  );
}

function ReportForm({ doctorId, doctorSlugFor, onClose }: { doctorId: string; doctorSlugFor: string; onClose: () => void }) {
  const [kind, setKind] = useState<"wrong_info" | "remove_me">("wrong_info");
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const send = async () => {
    await fetch(`/api/public/unclaimed/doctors/${doctorId}/report`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, note: note.trim() || null }) });
    setSent(true);
  };
  if (sent) return <p role="status" className="mt-3 text-sm text-dd-text">Thank you. Our team will check this{kind === "remove_me" ? " and remove the profile within 48 hours" : ""}.</p>;
  return (
    <div className="mt-3 rounded-[14px] border border-dd-line p-3 space-y-2">
      <label className="flex gap-2 text-sm"><input type="radio" name="report" checked={kind === "wrong_info"} onChange={() => setKind("wrong_info")} /> Something here is wrong</label>
      <label className="flex gap-2 text-sm"><input type="radio" name="report" checked={kind === "remove_me"} onChange={() => setKind("remove_me")} /> I am this doctor: remove this profile</label>
      <input className="w-full h-11 rounded-xl border border-dd-line px-3 text-sm" maxLength={180} placeholder="What should we change? (optional)" value={note} onChange={(e) => setNote(e.target.value)} aria-label="What should we change" />
      <p className="text-[13px] text-dd-dim">Are you this doctor? <Link href={`/doctors/${doctorSlugFor}/claim`} className="font-bold underline">Claim the profile</Link> to correct it yourself, or to let patients book you instantly with 1HMS.</p>
      <div className="flex gap-2">
        <button type="button" className="h-10 rounded-xl bg-dd-teal px-4 text-sm font-bold text-white" onClick={send}>Send</button>
        <button type="button" className="h-10 rounded-xl border border-dd-line px-4 text-sm" onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}
