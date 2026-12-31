"use client";

import { useState } from "react";
import { CalendarClock } from "lucide-react";
import { toast } from "sonner";
import { contributorApi } from "@/lib/contributor/client";
import { messageOf } from "@/lib/contributor/hooks";
import { input, primaryBtn, secondaryBtn } from "./ui";

/** "5 Jan 2027, 9:00 am" in the reader's own time zone. */
export const formatWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

/** An ISO time as the value of a datetime-local box (the person's own clock, no zone). */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

interface Props {
  slug: string;
  scheduledFor: string | null;
  /** Approved already, and held back until the date. */
  waiting: boolean;
  /** The author may still set or change the date: readers have not seen the article. */
  canSchedule: boolean;
  /** Whether this writer's own Publish button puts the article live (a verified doctor) or it goes to a reviewer first. */
  selfPublish: boolean;
  onChange: (next: { scheduledFor: string | null; waitingForDate: boolean; canSchedule: boolean }) => void;
  panelClass: string;
  titleClass: string;
}

/** The author chooses when the article goes live. It is still reviewed as usual; readers see it from that moment. */
export default function PublishDatePanel({ slug, scheduledFor, waiting, canSchedule, selfPublish, onChange, panelClass, titleClass }: Props) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ahead = !!scheduledFor && new Date(scheduledFor).getTime() > Date.now();

  const save = async (iso: string | null) => {
    setBusy(true);
    setError("");
    try {
      const a = await contributorApi.scheduleArticle(slug, iso);
      onChange({ scheduledFor: a.scheduledFor ?? null, waitingForDate: !!a.waitingForDate, canSchedule: !!a.canSchedule });
      setEditing(false);
      toast.success(iso ? `It will go live on ${formatWhen(iso)}.` : waiting ? "The date is removed. The article is live now." : "The date is removed.");
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };
  const set = () => {
    const when = value ? new Date(value) : null;
    if (!when || Number.isNaN(when.getTime())) return setError("Choose a date and time.");
    if (when.getTime() <= Date.now()) return setError("Choose a date and time in the future.");
    void save(when.toISOString());
  };

  if (!canSchedule && !ahead) return null;
  return (
    <section className={panelClass} aria-labelledby="af-publish-date">
      <h2 id="af-publish-date" className={`${titleClass} flex items-center gap-2`}><CalendarClock className="w-4 h-4 text-slate-400" aria-hidden="true" /> Publishing date <span className="font-normal text-slate-400">(optional)</span></h2>
      {ahead ? (
        <p className="text-sm text-slate-700">
          {waiting ? "Approved. It goes live on " : "It will go live on "}<b className="text-slate-900">{formatWhen(scheduledFor!)}</b>{waiting ? "." : selfPublish ? ", once you publish it." : ", once it is approved."}
        </p>
      ) : (
        <p className="text-xs text-slate-500">{selfPublish ? "It goes live as soon as you publish it. Choose a date to hold it until then." : "It goes live as soon as it is approved. Choose a date to hold it until then."}</p>
      )}

      {canSchedule && !editing && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={`${secondaryBtn} !px-3 !py-2`} disabled={busy} onClick={() => { setValue(ahead ? toLocalInput(scheduledFor!) : ""); setError(""); setEditing(true); }}>{ahead ? "Change date" : "Choose a date"}</button>
          {ahead && <button type="button" className={`${secondaryBtn} !px-3 !py-2`} disabled={busy} onClick={() => void save(null)}>{waiting ? "Publish now" : "Remove date"}</button>}
        </div>
      )}
      {canSchedule && editing && (
        <div className="space-y-2">
          <label htmlFor="af-publish-when" className="block text-xs font-bold text-slate-700">Go live on (your local time)</label>
          <input id="af-publish-when" type="datetime-local" className={input} value={value} onChange={(e) => setValue(e.target.value)} />
          <div className="flex gap-2">
            <button type="button" className={`${primaryBtn} !px-3 !py-2`} disabled={busy} onClick={set}>{busy ? "Saving…" : "Set date"}</button>
            <button type="button" className={`${secondaryBtn} !px-3 !py-2`} disabled={busy} onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="text-xs font-medium text-red-600">{error}</p>}
    </section>
  );
}
