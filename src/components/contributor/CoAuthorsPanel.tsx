"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { contributorApi } from "@/lib/contributor/client";
import { messageOf } from "@/lib/contributor/hooks";
import type { CoAuthorPerson } from "@/lib/contributor/types";
import { input } from "./ui";

export const MAX_CO_AUTHORS = 5;
const STATUS: Record<string, { label: string; tone: string }> = {
  INVITED: { label: "Invited", tone: "bg-[#fdf3e3] text-[#7a4a06] border-[#ecd3a6]" },
  ACCEPTED: { label: "Accepted", tone: "bg-dd-tint text-dd-teal border-dd-line" },
  DECLINED: { label: "Declined", tone: "bg-dd-ground text-dd-text border-dd-line" },
};

/**
 * The article's other writers. The author finds an approved contributor by name and invites them; the name appears on the article
 * only once that person accepts. Shown once the article has been saved (it needs an address to attach people to).
 */
export default function CoAuthorsPanel({ slug, disabled, panelClass, titleClass }: { slug: string; disabled?: boolean; panelClass: string; titleClass: string }) {
  const [people, setPeople] = useState<CoAuthorPerson[] | null>(null);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<CoAuthorPerson[]>([]);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const latest = useRef(0);

  useEffect(() => {
    let live = true;
    contributorApi.coAuthors(slug).then((p) => { if (live) setPeople(p); }).catch(() => { if (live) setPeople([]); });
    return () => { live = false; };
  }, [slug]);

  // Search as the person types, after a short pause, from three letters on.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) { setFound([]); setSearching(false); return; }
    const mine = ++latest.current;
    setSearching(true);
    const t = setTimeout(() => {
      contributorApi.findPeople(q)
        .then((r) => { if (latest.current === mine) setFound(r); })
        .catch(() => { if (latest.current === mine) setFound([]); })
        .finally(() => { if (latest.current === mine) setSearching(false); });
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const change = async (work: () => Promise<CoAuthorPerson[]>) => {
    setBusy(true);
    setError("");
    try { setPeople(await work()); setQuery(""); setFound([]); } catch (e) { setError(messageOf(e)); } finally { setBusy(false); }
  };

  const list = people ?? [];
  const full = list.length >= MAX_CO_AUTHORS;
  const choices = found.filter((f) => !list.some((p) => p.contributorId === f.contributorId));

  return (
    <section className={panelClass} aria-labelledby="af-coauthors">
      <h2 id="af-coauthors" className={titleClass}>Co-authors <span className="font-normal text-dd-dim">(optional)</span></h2>
      <p className="text-xs text-dd-dim">Invite someone you wrote this with. Their name appears on the article after they accept.</p>

      {list.length > 0 && (
        <ul className="space-y-2 list-none p-0">
          {list.map((p) => (
            <li key={p.contributorId} className="flex items-center gap-2 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-dd-ink truncate">{p.name}</p>
                {p.line && <p className="text-xs text-dd-dim truncate">{p.line}</p>}
              </div>
              <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${STATUS[p.status ?? "INVITED"]?.tone ?? STATUS.INVITED.tone}`}>{STATUS[p.status ?? "INVITED"]?.label ?? "Invited"}</span>
              {!disabled && (
                <button type="button" aria-label={`Remove ${p.name}`} disabled={busy} className="p-1 rounded-lg text-dd-dim hover:text-[#a3341a] hover:bg-[#fdf0ec] focus-visible:outline focus-visible:outline-2 focus-visible:outline-dd-teal"
                  onClick={() => void change(() => contributorApi.removeCoAuthor(slug, p.contributorId))}>
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {!disabled && !full && (
        <div className="space-y-1.5">
          <div className="relative">
            <Search className="w-4 h-4 text-dd-dim absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input aria-label="Find a contributor by name" className={`${input} !pl-9`} placeholder="Type a name" value={query} maxLength={60} onChange={(e) => setQuery(e.target.value)} />
            {searching && <Loader2 className="w-4 h-4 animate-spin text-dd-dim absolute right-3 top-1/2 -translate-y-1/2" aria-label="Searching" />}
          </div>
          {choices.length > 0 && (
            <ul className="rounded-xl border border-dd-line divide-y divide-dd-line list-none p-0 overflow-hidden">
              {choices.map((p) => (
                <li key={p.contributorId}>
                  <button type="button" disabled={busy} className="w-full text-left px-3 py-2 hover:bg-dd-tint focus-visible:outline focus-visible:outline-2 focus-visible:outline-dd-teal disabled:opacity-50"
                    onClick={() => void change(() => contributorApi.inviteCoAuthor(slug, p.contributorId))}>
                    <span className="block text-sm font-semibold text-dd-ink">{p.name}</span>
                    {p.line && <span className="block text-xs text-dd-dim">{p.line}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {query.trim().length >= 3 && !searching && choices.length === 0 && <p className="text-xs text-dd-dim">Nobody found. Only people with an approved Health Wiki profile can be invited.</p>}
        </div>
      )}
      {full && !disabled && <p className="text-xs text-dd-dim">An article can have up to {MAX_CO_AUTHORS} co-authors.</p>}
      {error && <p role="alert" className="text-xs font-medium text-[#a3341a]">{error}</p>}
    </section>
  );
}
