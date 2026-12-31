"use client";

import { useId, useState } from "react";
import { BellPlus, CheckCircle2 } from "lucide-react";

/**
 * "Follow" on a writer's page: the reader leaves an email address and gets a link to confirm. No account is needed.
 * New articles then arrive by email, each with a link that stops them.
 */
export default function FollowWriter({ writerId, name }: { writerId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const id = useId();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return setError("Enter a valid email address.");
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/public/health-wiki/follow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ writerId, email: value }) });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) setError(res.status === 429 ? "Too many tries. Please wait a minute and try again." : data.message ?? "Something went wrong. Please try again.");
      else setDone(data.message ?? "Check your inbox to confirm.");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <p role="status" className="flex items-start gap-2 rounded-xl bg-teal-50 border border-teal-100 px-4 py-3 text-sm font-semibold text-brand-teal-ink max-w-md">
        <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" /> {done}
      </p>
    );
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 min-h-[48px] px-6 rounded-xl border-[1.5px] border-brand-teal text-brand-teal-ink bg-white text-sm font-bold hover:bg-teal-50 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal">
        <BellPlus className="w-4 h-4" aria-hidden="true" /> Follow
      </button>
    );
  }
  return (
    <form onSubmit={submit} noValidate className="w-full max-w-md rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
      <label htmlFor={`${id}-email`} className="block text-sm font-bold text-slate-900">Get {name}&apos;s new articles by email</label>
      <div className="flex flex-col sm:flex-row gap-2">
        <input id={`${id}-email`} type="email" inputMode="email" autoComplete="email" autoFocus required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com"
          aria-describedby={`${id}-note`} aria-invalid={!!error}
          className="flex-1 min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/20" />
        <button type="submit" disabled={busy} className="min-h-[48px] px-5 rounded-xl bg-brand-teal-ink text-white text-sm font-bold hover:opacity-90 disabled:opacity-60 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal">
          {busy ? "Sending…" : "Follow"}
        </button>
      </div>
      {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}
      <p id={`${id}-note`} className="text-xs text-slate-600">We send a link to confirm first. One email for each new article, nothing else, and every email has a link to stop.</p>
    </form>
  );
}
