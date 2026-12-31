"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { contributorApi } from "@/lib/contributor/client";
import { messageOf } from "@/lib/contributor/hooks";
import type { CoAuthorInvite } from "@/lib/contributor/types";
import { card, primaryBtn, secondaryBtn } from "./ui";

/** Invitations to be a co-author, on the contributor's home page. Renders nothing when there are none. */
export default function CoAuthorInvites() {
  const [invites, setInvites] = useState<CoAuthorInvite[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    contributorApi.coAuthorInvites().then((i) => { if (live) setInvites(i); }).catch(() => undefined);
    return () => { live = false; };
  }, []);

  const answer = async (slug: string, accept: boolean) => {
    setBusy(slug);
    try {
      setInvites(await contributorApi.answerCoAuthorInvite(slug, accept));
      toast.success(accept ? "You are now a co-author of this article." : "Invitation declined.");
    } catch (e) {
      toast.error(messageOf(e));
    } finally {
      setBusy(null);
    }
  };

  if (invites.length === 0) return null;
  return (
    <section aria-labelledby="coauthor-invites" className={`${card} p-4 sm:p-5 border-amber-200 bg-amber-50/50`}>
      <h2 id="coauthor-invites" className="font-display font-bold text-slate-900 mb-3">You are invited as a co-author</h2>
      <ul className="space-y-3 list-none p-0">
        {invites.map((i) => (
          <li key={i.slug} className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-slate-900">{i.title || "Untitled article"}</p>
              <p className="text-xs text-slate-600">{i.authorName ? `Invited by ${i.authorName}. ` : ""}Your name appears on the article only if you accept.</p>
            </div>
            <div className="flex gap-2">
              <button type="button" className={`${primaryBtn} !py-2`} disabled={busy === i.slug} onClick={() => void answer(i.slug, true)}>Accept</button>
              <button type="button" className={`${secondaryBtn} !py-2`} disabled={busy === i.slug} onClick={() => void answer(i.slug, false)}>Decline</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
