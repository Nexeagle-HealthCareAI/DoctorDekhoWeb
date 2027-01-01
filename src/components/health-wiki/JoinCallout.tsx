import Link from "next/link";
import { CONTRIBUTOR_ENABLED } from "@/lib/contributor/session";

/** Invitation to write for or review the Health Wiki. Hidden until the contributor area is switched on. */
export default function JoinCallout() {
  if (!CONTRIBUTOR_ENABLED) return null;
  return (
    <section aria-labelledby="join-wiki-heading" className="rounded-[14px] border border-dd-line bg-white p-4">
      <h2 id="join-wiki-heading" className="font-sans text-[17px] font-bold leading-snug tracking-normal text-dd-ink">Write for the Health Wiki</h2>
      <p className="mt-1 text-[15px] text-dd-text">Doctors, health workers and writers can share what they know, or help us check what we publish.</p>
      <Link href="/contribute/join" className="mt-3.5 flex h-12 items-center justify-center rounded-xl border-[1.5px] border-dd-teal bg-white px-4 font-semibold text-dd-deep">Join as a contributor</Link>
    </section>
  );
}
