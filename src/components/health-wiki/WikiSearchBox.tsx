import { MAX_QUERY_LENGTH, SEARCH_PATH } from "@/lib/health-wiki/topics";

/** Search across every published article. A plain form, so it works before the page's scripts have loaded. */
export default function WikiSearchBox({ query = "", autoFocus = false }: { query?: string; autoFocus?: boolean }) {
  return (
    <form action={SEARCH_PATH} method="get" role="search" aria-label="Search the Health Wiki" className="flex max-w-[640px] gap-2">
      <input
        type="search" name="q" defaultValue={query} maxLength={MAX_QUERY_LENGTH} autoFocus={autoFocus} aria-label="Search articles" placeholder="Illness, topic or doctor"
        className="h-[52px] min-w-0 flex-1 rounded-xl border-[1.5px] border-dd-edge bg-white px-3.5 text-base text-dd-ink placeholder:text-dd-dim focus:outline-none focus:ring-2 focus:ring-dd-teal"
      />
      <button type="submit" className="h-[52px] shrink-0 rounded-xl bg-dd-teal px-5 font-semibold text-white">Search</button>
    </form>
  );
}
