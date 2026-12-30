import { Search } from "lucide-react";
import { MAX_QUERY_LENGTH, SEARCH_PATH } from "@/lib/health-wiki/topics";

/** Search across every published article. A plain form, so it works before the page's scripts have loaded. */
export default function WikiSearchBox({ query = "", autoFocus = false }: { query?: string; autoFocus?: boolean }) {
  return (
    <form action={SEARCH_PATH} method="get" role="search" aria-label="Search the Health Wiki" className="flex gap-2 max-w-2xl mb-6">
      <div className="relative flex-1">
        <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
        <input
          type="search" name="q" defaultValue={query} maxLength={MAX_QUERY_LENGTH} autoFocus={autoFocus} aria-label="Search articles"
          placeholder="Search articles, topics or writers"
          className="w-full pl-11 pr-4 py-3 rounded-full border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/20"
        />
      </div>
      <button type="submit" className="px-5 py-3 rounded-full bg-brand-teal-ink text-white text-sm font-bold hover:bg-brand-teal-ink/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal">Search</button>
    </form>
  );
}
