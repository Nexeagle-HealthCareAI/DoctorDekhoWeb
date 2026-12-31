"use client";

import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";

const TEXT = {
  confirm: { title: "Confirm your email", ask: "Press the button to start getting this writer's new articles by email.", button: "Yes, email me new articles", busy: "Confirming…", doneTitle: "You are following" },
  stop: { title: "Stop these emails", ask: "Press the button and we will stop sending you this writer's new articles.", button: "Stop the emails", busy: "Stopping…", doneTitle: "Emails stopped" },
} as const;

/** The page a follower email opens. The button does the work: opening the link alone changes nothing. */
export default function FollowAnswer({ action }: { action: "confirm" | "stop" }) {
  const token = useSearchParams().get("t") ?? "";
  const t = TEXT[action];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ message: string; writerName: string | null } | null>(null);

  const go = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/public/health-wiki/follow/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
      const data = (await res.json().catch(() => ({}))) as { message?: string; writerName?: string | null };
      if (res.ok) setDone({ message: data.message ?? "Done.", writerName: data.writerName ?? null });
      else setError(data.message ?? "Something went wrong. Please try again.");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-8 sm:p-10 text-center max-w-lg mx-auto">
      {done ? (
        <div role="status">
          <h1 className="font-display text-2xl font-extrabold text-slate-900">{t.doneTitle}{action === "confirm" && done.writerName ? ` ${done.writerName}` : ""}</h1>
          <p className="text-slate-700 mt-3">
            {action === "confirm"
              ? `We will email you when ${done.writerName ?? "this writer"} publishes a new article. Every email has a link to stop.`
              : `You will get no more emails about ${done.writerName ? `${done.writerName}'s` : "this writer's"} articles.`}
          </p>
          <Link href="/health" className="inline-block mt-6 text-sm font-bold text-brand-teal-ink hover:underline">Go to the Health Wiki</Link>
        </div>
      ) : (
        <>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">{t.title}</h1>
          <p className="text-slate-700 mt-3">{token ? t.ask : "This link is not complete. Open the link from the email again."}</p>
          {token && (
            <button type="button" onClick={go} disabled={busy}
              className="mt-6 inline-flex items-center justify-center min-h-[48px] px-6 rounded-xl bg-brand-teal-ink text-white text-sm font-bold hover:opacity-90 disabled:opacity-60 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal">
              {busy ? t.busy : t.button}
            </button>
          )}
          {error && <p role="alert" className="text-sm font-medium text-red-600 mt-4">{error}</p>}
        </>
      )}
    </div>
  );
}
