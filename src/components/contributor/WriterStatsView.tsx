"use client";

import Link from "next/link";
import { Eye, Heart, TrendingDown, TrendingUp, Users } from "lucide-react";
import { STATS_PERIODS, type WriterStats } from "@/lib/contributor/types";
import { cn } from "@/lib/utils";
import { card } from "./ui";

const n = (v: number) => v.toLocaleString("en-IN");
const dayLabel = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const publicPath = (a: { slug: string; type: string }) => `${a.type === "SECTOR_UPDATE" ? "/insights" : "/health/conditions"}/${a.slug}`;

/** "+25% on the 30 days before", or nothing when there is no earlier readership to compare with. */
export function changeText(now: number, before: number, days: number): { text: string; up: boolean } | null {
  if (before <= 0) return null;
  const pct = Math.round(((now - before) / before) * 100);
  if (pct === 0) return { text: `Same as the ${days} days before`, up: true };
  return { text: `${pct > 0 ? "+" : "−"}${Math.abs(pct)}% on the ${days} days before`, up: pct > 0 };
}

function Tile({ label, value, icon, note }: { label: string; value: number; icon: React.ReactNode; note?: React.ReactNode }) {
  return (
    <div className={cn(card, "p-5")}>
      <p className="text-xs font-bold text-slate-500 flex items-center gap-1.5">{icon}{label}</p>
      <p className="font-display text-3xl font-extrabold text-slate-900 tabular-nums mt-1">{n(value)}</p>
      {note && <p className="text-xs mt-1">{note}</p>}
    </div>
  );
}

/** One bar a day. A bar's exact figure shows on hover; the table below it gives the same numbers to a screen reader. */
function DailyBars({ daily }: { daily: WriterStats["daily"] }) {
  const max = Math.max(1, ...daily.map((d) => d.views));
  const labelEvery = daily.length <= 7 ? 1 : daily.length <= 30 ? 5 : 15;
  return (
    <figure className="m-0">
      <div className="flex items-end gap-[2px] sm:gap-1 h-40" aria-hidden="true">
        {daily.map((d) => (
          <div key={d.date} className="group relative flex-1 h-full flex items-end" title={`${dayLabel(d.date)}: ${n(d.views)} views, ${n(d.likes)} helpful`}>
            <div className="w-full rounded-t bg-brand-teal/80 group-hover:bg-brand-teal transition-colors" style={{ height: `${d.views === 0 ? 0 : Math.max(3, (d.views / max) * 100)}%` }} />
          </div>
        ))}
      </div>
      <div className="flex gap-[2px] sm:gap-1 border-t border-slate-200 pt-1" aria-hidden="true">
        {daily.map((d, i) => (
          <span key={d.date} className="flex-1 text-[10px] text-slate-500 whitespace-nowrap overflow-visible">{i % labelEvery === 0 ? dayLabel(d.date) : ""}</span>
        ))}
      </div>
      <figcaption className="text-xs text-slate-500 mt-2">Views each day. The busiest day had {n(max === 1 && daily.every((d) => d.views === 0) ? 0 : max)}.</figcaption>
      <table className="sr-only">
        <caption>Views and helpful votes each day</caption>
        <thead><tr><th>Day</th><th>Views</th><th>Helpful</th></tr></thead>
        <tbody>{daily.map((d) => <tr key={d.date}><td>{dayLabel(d.date)}</td><td>{d.views}</td><td>{d.likes}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}

export default function WriterStatsView({ stats, onDays, busy = false }: { stats: WriterStats; onDays: (days: number) => void; busy?: boolean }) {
  const change = changeText(stats.periodViews, stats.previousViews, stats.days);
  const articles = [...stats.articles].sort((a, b) => b.periodViews - a.periodViews || b.views - a.views);

  return (
    <div className={cn("space-y-6", busy && "opacity-60")} aria-busy={busy}>
      <div role="group" aria-label="Period" className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
        {STATS_PERIODS.map((d) => (
          <button key={d} type="button" aria-pressed={stats.days === d} onClick={() => onDays(d)}
            className={cn("px-4 py-2 rounded-lg text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-teal", stats.days === d ? "bg-brand-teal text-white" : "text-slate-600 hover:bg-slate-50")}>
            {d} days
          </button>
        ))}
      </div>

      {stats.articles.length === 0 ? (
        <div className={cn(card, "p-8 text-center")}>
          <p className="font-bold text-slate-900">Nothing to show yet</p>
          <p className="text-sm text-slate-600 mt-1">Once an article of yours is live, its views and helpful votes appear here.</p>
          <Link href="/contribute/write" className="inline-block mt-4 text-sm font-bold text-brand-teal hover:underline">Write an article</Link>
        </div>
      ) : (
        <>
          <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
            <Tile label={`Views, last ${stats.days} days`} value={stats.periodViews} icon={<Eye className="w-4 h-4" aria-hidden="true" />}
              note={change && <span className={cn("inline-flex items-center gap-1 font-semibold", change.up ? "text-emerald-700" : "text-slate-600")}>{change.up ? <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" /> : <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />}{change.text}</span>} />
            <Tile label={`Helpful, last ${stats.days} days`} value={stats.periodLikes} icon={<Heart className="w-4 h-4" aria-hidden="true" />} />
            <Tile label="Views, all time" value={stats.totalViews} icon={<Eye className="w-4 h-4" aria-hidden="true" />} />
            <Tile label="Helpful, all time" value={stats.totalLikes} icon={<Heart className="w-4 h-4" aria-hidden="true" />} />
          </div>

          {stats.followers !== undefined && (
            <p className={cn(card, "px-5 py-4 text-sm text-slate-700 flex items-center gap-2")}>
              <Users className="w-4 h-4 text-slate-400" aria-hidden="true" />
              <span><b className="text-slate-900 tabular-nums">{n(stats.followers)}</b> {stats.followers === 1 ? "reader follows" : "readers follow"} you and {stats.followers === 1 ? "gets" : "get"} your new articles by email.</span>
            </p>
          )}

          <section className={cn(card, "p-5")} aria-labelledby="ws-daily">
            <h2 id="ws-daily" className="font-display font-extrabold text-slate-900 mb-4">Day by day</h2>
            <DailyBars daily={stats.daily} />
          </section>

          <section className={cn(card, "p-5")} aria-labelledby="ws-articles">
            <h2 id="ws-articles" className="font-display font-extrabold text-slate-900 mb-3">Your articles</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                    <th scope="col" className="py-2 pr-3 font-bold">Article</th>
                    <th scope="col" className="py-2 px-3 font-bold text-right whitespace-nowrap">Views, {stats.days} days</th>
                    <th scope="col" className="py-2 px-3 font-bold text-right whitespace-nowrap">Helpful, {stats.days} days</th>
                    <th scope="col" className="py-2 px-3 font-bold text-right whitespace-nowrap">Views, all time</th>
                    <th scope="col" className="py-2 pl-3 font-bold text-right whitespace-nowrap">Helpful, all time</th>
                  </tr>
                </thead>
                <tbody>
                  {articles.map((a) => (
                    <tr key={a.slug} className="border-b border-slate-100 last:border-0">
                      <th scope="row" className="py-3 pr-3 text-left font-semibold min-w-[14rem]">
                        <Link href={publicPath(a)} className="text-slate-900 hover:text-brand-teal hover:underline">{a.title}</Link>
                        {a.myRole === "COAUTHOR" && <span className="block text-xs font-normal text-slate-500">You are a co-author</span>}
                      </th>
                      <td className="py-3 px-3 text-right tabular-nums font-bold text-slate-900">{n(a.periodViews)}</td>
                      <td className="py-3 px-3 text-right tabular-nums">{n(a.periodLikes)}</td>
                      <td className="py-3 px-3 text-right tabular-nums text-slate-600">{n(a.views)}</td>
                      <td className="py-3 pl-3 text-right tabular-nums text-slate-600">{n(a.likes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-500 mt-3">A reader counts once a day for each article. Days run on world time (UTC), so today&apos;s bar starts at 5:30 am in India.</p>
          </section>
        </>
      )}
    </div>
  );
}
