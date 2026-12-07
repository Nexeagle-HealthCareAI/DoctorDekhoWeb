import Link from "next/link";
import { Clock, MapPin, Stethoscope } from "lucide-react";
import { opdText, type UnclaimedDoctor } from "@/lib/api/unclaimedShared";

// "More doctors nearby · appointment by request" under the partner doctors on a specialty-and-town page. A separate, labelled section
// so the "Book" button keeps meaning instant booking, and partner doctors stay first. Server-rendered, so the doctors are in the HTML.
export default function MoreDoctorsNearby({ doctors, heading }: { doctors: UnclaimedDoctor[]; heading: string }) {
  if (doctors.length === 0) return null;
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10" aria-labelledby="more-doctors">
      <h2 id="more-doctors" className="font-display text-xl font-bold text-slate-900">{heading}</h2>
      <p className="text-sm text-slate-500 mt-1">Appointment by request: we confirm with the clinic and message you on WhatsApp. Profiles not yet claimed by the doctors.</p>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {doctors.map((d) => {
          const ch = d.chambers[0];
          return (
            <li key={d.id} className="rounded-[28px] border border-slate-100 bg-white shadow-sm p-5 flex flex-col gap-3">
              <div className="flex gap-3 items-start">
                <div aria-hidden="true" className="w-12 h-12 rounded-2xl bg-slate-200 text-slate-500 grid place-items-center shrink-0"><Stethoscope className="w-5 h-5" /></div>
                <div className="min-w-0">
                  <Link href={`/doctors/${d.slug}`} className="font-display font-bold text-slate-900 hover:underline">{d.name}</Link>
                  <p className="text-sm text-slate-600">{[d.specialty, d.qualifications].filter(Boolean).join(" · ")}</p>
                  <span className="mt-1 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">Profile not yet claimed</span>
                </div>
              </div>
              {ch && (
                <>
                  <p className="flex gap-2 text-sm text-slate-700"><MapPin className="w-4 h-4 mt-0.5 text-slate-500 shrink-0" />{ch.clinic.name}, {ch.clinic.city}</p>
                  <p className="flex gap-2 text-sm text-slate-700"><Clock className="w-4 h-4 mt-0.5 text-slate-500 shrink-0" />{opdText(ch.days)}</p>
                </>
              )}
              <Link href={`/doctors/${d.slug}`} className="mt-auto h-11 rounded-2xl border border-slate-900 text-slate-900 font-bold text-sm flex items-center justify-center">Request Appointment</Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
