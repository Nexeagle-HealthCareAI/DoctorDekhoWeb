"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { openVita } from "@/lib/vita/open";
import { useIsRestoring } from "@tanstack/react-query";
import { fuzzyMatches } from "@/lib/filters/fuzzyMatch";
import dynamic from "next/dynamic";
import { ChevronLeft, ChevronRight, Loader2, Map as MapIcon } from "lucide-react";
import DoctorCard from "./DoctorCard";
import LocationButton from "./LocationSheet";
import { problemFor } from "./problems";
import EmergencyBanner from "./EmergencyBanner";
import SearchFollowUp from "./SearchFollowUp";
import { specialties } from "@/data/patient";
import type { CityOption, Doctor } from "@/data/patient";
import { useDoctorNameSearch, usePaginatedDoctors, useSmartSearch, type SmartSearchIntent } from "@/lib/api/hooks";
import { looksLikeDoctorName, nameMatches, nameWords } from "@/lib/filters/doctorName";
import { haversineDistance, getDrivingDistances } from "@/lib/geo";
import { cn } from "@/lib/utils";
import { trackEvent, recordLead } from "@/lib/analytics";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { translateSpecialty } from "@/lib/i18n/specialties";

// Doctors shown per pagination page (numbered Previous/Next controls), independent of the
// server's own fetch batch size (still 24/request — see usePaginatedDoctors) — that's an
// internal loading-efficiency detail, not what a patient sees on screen at once.
const PAGE_SIZE = 10;

const WIDEN = "h-12 rounded-xl border-[1.5px] border-dd-teal bg-white px-4 text-sm font-semibold text-dd-deep";

interface DoctorDirectoryProps {
  /** A page made for one place (/specialties/{specialty}/{city}) lists only that place. */
  city: CityOption | null;
  area?: string;
  /** Where distances are measured from; null when it is not known. */
  coords?: { lat: number; lon: number } | null;
  /** The patient chose another place to measure from. */
  onNewPlace: () => void;
  /** "Show doctors in all places". */
  onAnywhere: () => void;
  query: string;
  specialtyId: string;
  /** Server-fetched, already-filtered doctors for this route (see src/lib/api/server.ts's
   * getAllDoctors + src/lib/filters/doctorLocation.ts). Seeds the first render — server AND
   * client hydration pass — with real content instead of an empty array. */
  initialDoctors?: Doctor[];
  /** On a phone the list has the screen to itself after a problem is chosen; this goes back to the problems. */
  onBack?: () => void;
}

// Builds the compact page-number list for the pagination bar — all pages when there are few
// (<=7), otherwise first/last plus a moving window around the current page with "ellipsis"
// markers, so the bar stays a fixed, scannable width even once a specialty/city has many pages.
function paginationItems(current: number, total: number): (number | "ellipsis")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const items: (number | "ellipsis")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) items.push("ellipsis");
  for (let p = start; p <= end; p++) items.push(p);
  if (end < total - 1) items.push("ellipsis");
  items.push(total);
  return items;
}

// The map code is large, so it loads only when the patient asks for the map.
const DoctorsMap = dynamic(() => import("./DoctorsMap"), { ssr: false });
const MAP_ON = Boolean(process.env.NEXT_PUBLIC_MAPBOX_TOKEN);
const chip = (on: boolean) => cn("h-11 whitespace-nowrap rounded-[10px] border px-3 text-[13px] font-semibold md:text-sm", on ? "border-dd-teal bg-dd-teal text-white" : "border-dd-edge bg-white text-dd-ink");
const RADIUS_CHOICES = [10, 25, 50, 100, 200];
const NEARBY_SPECIALTIES = new Set(["general", "gastroenterology", "pediatrics", "gynecology", "orthopedics", "dentistry", "ophthalmology"]);
// Problems a General Physician can see first when no such specialist is listed near the patient. Kept to the ones where
// that is ordinary practice: not eyes, teeth, bones, children or pregnancy.
const GENERAL_FIRST = new Set(["gastroenterology", "endocrinology", "pulmonology", "nephrology", "rheumatology", "neurology", "dermatology"]);

export default function DoctorDirectory({
  city,
  area,
  coords,
  onNewPlace,
  onAnywhere,
  query,
  specialtyId,
  initialDoctors,
  onBack,
}: DoctorDirectoryProps) {
  const { t, locale } = useTranslation();
  const [todayOnly, setTodayOnly] = useState(false);
  const [lowFee, setLowFee] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [onPin, setOnPin] = useState<string[]>([]);
  // People go to a nearby doctor for fever or a child, and travel for a specialist, so the starting range differs.
  // Once the patient picks a range, theirs stays.
  const [pickedRadius, setRadius] = useState<number | null>(null);
  const radius = pickedRadius ?? (specialtyId && !NEARBY_SPECIALTIES.has(specialtyId) ? 100 : 50);
  const [drivingData, setDrivingData] = useState<Record<string, { distanceKm: number, durationMin: number }>>({});

  // City/State are pushed server-side (the one unambiguous, always-correct filter — no
  // fallback-matching concerns, unlike specialty text) whenever a fixed city is active.
  // Live GPS "near me" browsing (coords set) has no server-side lat/lon filter, so it stays
  // unscoped here and is narrowed by the existing client-side haversine+radius filter below,
  // same as before pagination — just now applied incrementally as pages load in.
  const serverCity = !coords && city ? city.name : undefined;
  const serverState = !coords && city ? city.state : undefined;

  const hasSeedData = initialDoctors !== undefined;
  const {
    doctors: allDoctors,
    totalCount: serverTotalCount,
    isLoading: queryIsLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    isError: pagesErrored,
  } = usePaginatedDoctors({ city: serverCity, state: serverState }, initialDoctors);
  // The QueryClient persists to localStorage (see app/providers.tsx), so on a
  // repeat visit the client's very first render can already see a *restored*
  // cache — before the server ever rendered anything — while SSR always starts
  // from a clean "loading" state (no localStorage access). That mismatch (server
  // says "loading", client says "0 results") trips a hydration warning. Treat
  // "still restoring the persisted cache" as loading too, so the first client
  // render matches what the server sent — UNLESS we already seeded real content
  // server-side (`hasSeedData`), in which case the server rendered real doctor
  // cards and forcing "loading" on the client's hydration pass would flash a
  // spinner over content that's already correct, reintroducing the same class
  // of mismatch this guard was written to prevent.
  const isRestoring = useIsRestoring();
  const isLoading = queryIsLoading || (isRestoring && !hasSeedData);

  const specialtyMeta = specialties.find((s) => s.id === specialtyId);
  const specialtyName = specialtyMeta ? translateSpecialty(specialtyMeta.id, specialtyMeta.name, locale) : undefined;

  // Location (coords/area) + specialty-chip filtering — everything except the free-text
  // query, since the AI fallback below needs to re-filter from this same base rather than
  // the literal keyword match. City itself is already server-filtered above (serverCity/
  // serverState); area isn't, so it's still applied here.
  const everywhere = useMemo(() => {
    let list = allDoctors;
    if (coords) {
      list = list.map(d => {
        if (d.latitude != null && d.longitude != null) {
          return { ...d, distanceKm: haversineDistance(coords.lat, coords.lon, d.latitude, d.longitude) };
        }
        return { ...d, distanceKm: 999999 };
      });
    } else if (city && area) {
      list = list.filter((d) => d.area === area);
    }
    return list;
  }, [allDoctors, city, area, coords]);
  // Doctors whose hospital has no map pin stay in, without a distance, so nobody silently disappears.
  const placeFiltered = useMemo(
    () => (coords ? everywhere.filter((d) => d.distanceKm! <= radius || d.distanceKm === 999999) : everywhere),
    [everywhere, coords, radius]
  );
  const baseFiltered = useMemo(
    () => (specialtyId ? placeFiltered.filter((d) => d.specialtyId === specialtyId) : placeFiltered),
    [placeFiltered, specialtyId]
  );

  // Plain literal keyword match — instant, free, handles most real searches (doctor name,
  // specialty name, a focus-area word) with zero network cost.
  const keywordFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return baseFiltered;
    const words = nameWords(q);                    // "dr avinash" matches "Dr. Avinash Kumar" (title and dot aside)
    const exact = baseFiltered.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        nameMatches(d.name, words) ||
        d.specialty.toLowerCase().includes(q) ||
        d.focusAreas.some((a) => a.toLowerCase().includes(q))
    );
    if (exact.length > 0) return exact;
    // Nothing matched as typed: try again forgiving the spelling ("taqdees noori", "urolgist", "purnia").
    return baseFiltered.filter((d) =>
      fuzzyMatches(q, [d.name, d.specialty, d.city ?? "", d.hospitalName ?? "", ...(d.focusAreas ?? [])])
    );
  }, [baseFiltered, query]);

  // ── AI search fallback ──────────────────────────────────────────────────
  // Only fires when the literal keyword match above comes up empty AND the query looks
  // like more than a stray keystroke — i.e. exactly the "typed/spoke a symptom description
  // instead of a doctor/specialty name" case a plain substring match can't handle.
  const smartSearch = useSmartSearch();
  const [aiIntent, setAiIntent] = useState<SmartSearchIntent | null>(null);
  const [aiTriedForQuery, setAiTriedForQuery] = useState<string | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 4 || keywordFiltered.length > 0) {
      if (aiIntent) setAiIntent(null);
      return;
    }
    if (aiTriedForQuery === q) return;
    setAiTriedForQuery(q);
    smartSearch.mutate(q, {
      onSuccess: (intent) => {
        if (!intent.notConfigured) setAiIntent(intent);
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, keywordFiltered.length]);

  // ── Emergency check for keyword matches ─────────────────────────────────
  // The AI fallback above only runs when the keyword match is empty, so symptom text that
  // happens to match a doctor's profile ("chest pain", "saans") used to skip the router and its
  // emergency check entirely. This asks the router ONLY "is this an emergency?" (safetyOnly:
  // router only, never Groq, ~20 ms server-side) for every 4+ character search that DID match
  // doctors. The keyword results stay exactly as they are; only the banner can change.
  const safetyCheck = useSmartSearch();
  const [safetyEmergency, setSafetyEmergency] = useState<SmartSearchIntent["emergency"]>(null);
  const [safetyCheckedQuery, setSafetyCheckedQuery] = useState<string | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 4 || keywordFiltered.length === 0) {
      if (safetyEmergency) setSafetyEmergency(null);
      return;
    }
    if (safetyCheckedQuery === q) return;
    setSafetyCheckedQuery(q);
    setSafetyEmergency(null);
    safetyCheck.mutate(
      { query: q, safetyOnly: true },
      {
        onSuccess: (intent) => {
          // Ignore a late answer for a query the patient has already replaced.
          if (query.trim() === q) setSafetyEmergency(intent.emergency);
        },
      }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, keywordFiltered.length]);

  // Whichever path ran, an emergency answer wins over everything else on the page.
  const emergency = aiIntent?.emergency ?? safetyEmergency;

  // Answers to the router's follow-up question (SearchFollowUp). An age answer re-runs the same
  // search with ageGroup, so the router can settle (child + fever -> Paediatrics); a specialty pick
  // just shows that specialty's doctors, keeping the question on screen so the patient can switch.
  function answerAge(ageGroup: "child" | "adult") {
    const q = query.trim();
    smartSearch.mutate(
      { query: q, ageGroup },
      {
        onSuccess: (intent) => {
          if (!intent.notConfigured && query.trim() === q) setAiIntent(intent);
        },
      }
    );
  }
  function pickSpecialty(id: string) {
    setAiIntent((prev) => (prev ? { ...prev, specialtyId: id, specialtyIds: [id] } : prev));
  }

  const aiFiltered = useMemo(() => {
    if (!aiIntent) return null;
    let list = baseFiltered;
    // Vita read a doctor's name ("dr neha sarma" -> "neha sharma", spelled as listed) or a degree ("MD doctor")
    const name = aiIntent.filters?.doctorName?.toLowerCase().split(/\s+/).filter((w) => w.length >= 2) ?? [];
    if (name.length > 0) {
      const byName = list.filter((d) => name.every((w) => d.name.toLowerCase().includes(w)));
      if (byName.length > 0) return byName;
    }
    const degree = aiIntent.filters?.degree?.toUpperCase();
    if (degree) {
      const byDegree = list.filter((d) =>
        d.qualifications.toUpperCase().replace(/\./g, "").split(/[^A-Z]+/).includes(degree.toUpperCase())
      );
      if (byDegree.length > 0) list = byDegree;
    }
    if (aiIntent.specialtyIds.length > 0) {
      // Merge silently across every close-call candidate the router returned (not just the
      // top pick) — a plain headache genuinely might mean Neurology OR General Physician,
      // and forcing only #1 would hide correct doctors on ambiguous queries. Display order
      // within this wider set is handled by aiCandidateRank below, in the main sort.
      const idSet = new Set(aiIntent.specialtyIds);
      list = list.filter((d) => idSet.has(d.specialtyId));
    }
    if (aiIntent.city && aiIntent.city !== "NEAR_ME") {
      const cityQ = aiIntent.city.toLowerCase();
      const cityMatched = list.filter((d) => d.city?.toLowerCase().includes(cityQ));
      if (cityMatched.length > 0) list = cityMatched;
    }
    if (list.length === 0 && aiIntent.keywords.length > 0) {
      const kws = aiIntent.keywords.map((k) => k.toLowerCase());
      list = baseFiltered.filter((d) =>
        kws.some(
          (k) =>
            d.specialty.toLowerCase().includes(k) ||
            d.focusAreas.some((a) => a.toLowerCase().includes(k)) ||
            (d.about ?? "").toLowerCase().includes(k)
        )
      );
    }
    return list;
  }, [baseFiltered, aiIntent]);

  // Position of each candidate specialty in the router's own ranking (0 = top pick) — used
  // below so the merged multi-specialty result list still shows the top pick's doctors first,
  // rather than interleaving them with runner-up specialties in arbitrary order.
  const aiCandidateRank = useMemo(() => {
    if (!aiIntent || aiIntent.specialtyIds.length < 2) return null;
    const rank = new Map<string, number>();
    aiIntent.specialtyIds.forEach((id, idx) => {
      if (!rank.has(id)) rank.set(id, idx);
    });
    return rank;
  }, [aiIntent]);

  // A doctor's name ("dr avinash", or a name Vita read and spelled as listed): looked up on the server in every city,
  // since the grid holds only the loaded pages of the chosen city.
  const nameAsk = useMemo(() => {
    const vitaName = aiIntent?.filters?.kind === "name" ? aiIntent.filters.doctorName : null;
    if (vitaName) return nameWords(vitaName);
    return looksLikeDoctorName(query) ? nameWords(query) : [];
  }, [aiIntent, query]);
  const byName = useDoctorNameSearch(nameAsk);
  const nameFound = useMemo(() => {
    if (nameAsk.length === 0) return [];
    const seen = new Set<string>();
    return [...keywordFiltered.filter((d) => nameMatches(d.name, nameAsk)), ...(byName.data ?? [])]
      .filter((d) => nameMatches(d.name, nameAsk) && !seen.has(d.id) && seen.add(d.id));
  }, [nameAsk, keywordFiltered, byName.data]);
  const usingNameResults = nameFound.length > 0;

  // Nobody of the kind asked for within reach: show the General Physicians instead of an empty page, and say so.
  const wantedIds = specialtyId ? [specialtyId] : aiIntent?.specialtyIds ?? [];
  const generalInstead = useMemo(() => {
    if (nameFound.length > 0 || keywordFiltered.length > 0 || (aiFiltered?.length ?? 0) > 0) return [];
    if (wantedIds.length === 0 || !wantedIds.every((id) => GENERAL_FIRST.has(id))) return [];
    return placeFiltered.filter((d) => d.specialtyId === "general");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nameFound, keywordFiltered, aiFiltered, placeFiltered, wantedIds.join()]);

  const usingAiResults = !usingNameResults && keywordFiltered.length === 0 && aiFiltered !== null && aiFiltered.length > 0;
  const aiSpecialtyMeta = aiIntent?.specialtyId ? specialties.find((s) => s.id === aiIntent.specialtyId) : undefined;
  const aiSpecialtyName = aiSpecialtyMeta ? translateSpecialty(aiSpecialtyMeta.id, aiSpecialtyMeta.name, locale) : undefined;

  const filtered = useMemo(() => {
    const base = usingNameResults ? nameFound : usingAiResults && aiFiltered ? aiFiltered : generalInstead.length > 0 ? generalInstead : keywordFiltered;
    // Inject driving data if available
    const mapped = base.map(d => {
      const drive = drivingData[d.id];
      if (drive) {
        return { ...d, distanceKm: drive.distanceKm, drivingDurationMin: drive.durationMin };
      }
      return d;
    });

    const sorted = todayOnly ? mapped.filter((d) => d.isAvailableToday === true) : [...mapped];
    const feeOf = (d: Doctor) => d.discountedFee ?? d.fee ?? Infinity;
    sorted.sort((a, b) => {
      // A pin pressed on the map, then the cheapest if asked, then the best-matching kind of doctor, then who sits
      // today, then the nearest, then rating and experience.
      const pinned = Number(onPin.includes(b.id)) - Number(onPin.includes(a.id));
      if (pinned !== 0) return pinned;
      if (lowFee && feeOf(a) !== feeOf(b)) return feeOf(a) - feeOf(b);
      if (usingAiResults && aiCandidateRank) {
        const rankA = aiCandidateRank.get(a.specialtyId) ?? aiCandidateRank.size;
        const rankB = aiCandidateRank.get(b.specialtyId) ?? aiCandidateRank.size;
        if (rankA !== rankB) return rankA - rankB;
      }
      const today = Number(b.isAvailableToday === true) - Number(a.isAvailableToday === true);
      if (today !== 0) return today;
      const nearer = (a.distanceKm ?? 999999) - (b.distanceKm ?? 999999);
      if (nearer !== 0) return nearer;
      return (b.rating ?? 0) * 10 + b.experienceYears - ((a.rating ?? 0) * 10 + a.experienceYears);
    });
    return sorted;
  }, [keywordFiltered, aiFiltered, usingAiResults, usingNameResults, nameFound, generalInstead, aiCandidateRank, todayOnly, lowFee, onPin, drivingData]);

  // ── Pagination ───────────────────────────────────────────────────────────
  const [page, setPage] = useState(1);

  // A filter/sort change can shrink the result set out from under whatever page the user was
  // on (e.g. viewing page 3 of "all doctors", then picking a specialty with only 1 page of
  // matches) — reset to page 1 whenever the inputs that reshape `filtered` change, rather than
  // silently landing on a now-empty or out-of-range page.
  useEffect(() => {
    setPage(1);
  }, [query, specialtyId, city?.id, area, todayOnly, lowFee, onPin, usingAiResults]);

  // A new search starts with nothing pressed on the map.
  useEffect(() => setOnPin([]), [query, specialtyId]);

  // How many more of the same doctors a wider range would bring, for the line under the list.
  const further = useMemo(() => {
    if (!coords || usingNameResults) return null;
    const kinds = generalInstead.length > 0 ? ["general"] : specialtyId ? [specialtyId] : usingAiResults ? aiIntent?.specialtyIds ?? [] : [];
    if (query.trim() && kinds.length === 0) return null;
    const beyond = everywhere.filter((d) => d.distanceKm! > radius && d.distanceKm! < 999999 && (kinds.length === 0 || kinds.includes(d.specialtyId)));
    for (const km of RADIUS_CHOICES.filter((x) => x > radius)) {
      const n = beyond.filter((d) => d.distanceKm! <= km).length;
      if (n > 0) return { km, n };
    }
    return null;
  }, [coords, usingNameResults, generalInstead, specialtyId, usingAiResults, aiIntent, query, everywhere, radius]);

  // On-demand server-page fetching: only pull another server page (24 doctors) when the page
  // the visitor is actually ON needs data beyond what's loaded so far — NOT an eager
  // background drain of the entire server-side dataset. An earlier version fetched every
  // remaining server page proactively (just to show an exact "Page X of 48" count up front),
  // which against a directory with dozens of pages meant 40+ requests fired in quick
  // succession on every load — a real burst against the live EasyHMS environment, and a
  // contributor to observed 503s. This was never actually necessary: the very first page
  // response already reports `totalCount`, which is enough to size the pagination control
  // without fetching anything further (see `pageCount` below) — further pages are then only
  // fetched exactly when a visitor pages far enough to need them, capped at one attempt after
  // any failure (`pagesErrored`) so a struggling upstream can't be retried forever.
  useEffect(() => {
    if (isLoading || isFetchingNextPage || !hasNextPage || pagesErrored) return;
    const neededForCurrentPage = page * PAGE_SIZE;
    if (filtered.length >= neededForCurrentPage) return;
    fetchNextPage();
  }, [isLoading, isFetchingNextPage, hasNextPage, pagesErrored, page, filtered.length, fetchNextPage]);

  // Fetch real driving distances from OSRM for the top displayed doctors
  useEffect(() => {
    if (!coords) return;
    
    // Find doctors in the current list that have GPS but lack driving data
    const pending = filtered
      .filter(d => d.latitude != null && d.longitude != null && !drivingData[d.id])
      .slice(0, 50); // limit to 50 to respect OSRM public API limits
      
    if (pending.length === 0) return;

    const destinations = pending.map(d => ({
      id: d.id,
      lat: d.latitude!,
      lon: d.longitude!
    }));

    getDrivingDistances(coords.lat, coords.lon, destinations).then(results => {
      if (Object.keys(results).length > 0) {
        setDrivingData(prev => ({ ...prev, ...results }));
      }
    });
  }, [filtered, coords, drivingData]);

  // Debounced "search settled" tracking for the CMS "All Searches" report — fires ~800ms after
  // the last change to query/specialty/results rather than per keystroke, and only when there's
  // an actual search intent (free-text query or a specialty filter), not the default browse-all
  // state. This is the only place that knows the final result count, so it's the natural home for
  // this event rather than the search box itself (PatientHero.tsx).
  // One event per distinct search: results growing as more pages load, or this effect re-running
  // for the same query, must not log the search again (it used to, inflating the CMS search counts).
  const lastLoggedSearchRef = useRef<string | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (!q && !specialtyId) return;
    // Wait for the symptom router: logging before it answers recorded the same search twice
    // (once without AI results, once with).
    if (smartSearch.isPending || safetyCheck.isPending) return;

    const handle = setTimeout(() => {
      // When the AI path drove the results, log what it ACTUALLY predicted (aiIntent's own
      // specialtyId) rather than the manual filter chip's specialtyId state — the two aren't
      // the same thing: the AI fallback only fires when there's no manual filter match, so
      // logging the ambient `specialtyId` here would either be empty or, worse, stale from a
      // previous manual selection. This is what feeds the 1HMS-NLP-Router feedback loop, so
      // getting the predicted value right matters.
      const loggedSpecialtyId = usingAiResults ? aiIntent?.specialtyId ?? undefined : specialtyId || undefined;
      const searchKey = `${q.toLowerCase()}|${loggedSpecialtyId ?? ""}|${usingAiResults}`;
      if (lastLoggedSearchRef.current === searchKey) return;
      lastLoggedSearchRef.current = searchKey;

      trackEvent("search_performed", {
        specialtyId: loggedSpecialtyId,
        metadata: {
          query: q || undefined,
          // The place the patient chose (not GPS), so 1HMS can tell hospitals where people
          // look for care that nobody nearby is meeting. Live "near me" searches send nothing.
          city: !coords && city ? city.name : undefined,
          state: !coords && city ? city.state : undefined,
          area: !coords && city && area ? area : undefined,
          resultsCount: filtered.length,
          aiUsed: usingAiResults,
          method: usingAiResults ? aiIntent?.method ?? undefined : undefined,
          confidence: usingAiResults ? aiIntent?.confidence ?? undefined : undefined,
          modelVersion: usingAiResults ? aiIntent?.modelVersion ?? undefined : undefined,
          // Router decision (answer / clarify / abstain) and whether an emergency banner was
          // shown, from either path — lets the CMS count how often patients see the warning.
          decision: usingAiResults ? aiIntent?.decision ?? undefined : undefined,
          emergency: emergency ? true : undefined,
          emergencySource: emergency?.source,
          emergencyReasons: emergency && emergency.reasons.length > 0 ? emergency.reasons : undefined,
          // Full candidate set the router considered, not just the top pick — lets the
          // feedback-log correlation (CMSAPI SymptomRouterRepository) tell a genuine
          // misprediction apart from a booking that landed on a close-call runner-up we
          // deliberately showed. See CANDIDATE_MARGIN in the 1HMS-NLP-Router repo's
          // nlp_brain/config.py.
          candidateSpecialtyIds:
            usingAiResults && aiIntent && aiIntent.specialtyIds.length > 1
              ? aiIntent.specialtyIds
              : undefined,
        },
      });

      // Lead Generation (easyHMSWeb) -- only a real typed query counts as a name-search lead,
      // not specialty-chip-only browsing (q is checked, not just specialtyId). Not trying to
      // verify the query specifically matched a doctor/hospital NAME vs. some other field --
      // "broader signal" is the deliberate scope for this requirement. Capped to the first 5
      // distinct hospitals represented in the results so a broad query can't flood one search
      // into dozens of lead rows.
      if (q) {
        const seenHospitalIds = new Set<string>();
        for (const d of filtered) {
          if (!d.hospitalId || seenHospitalIds.has(d.hospitalId)) continue;
          if (seenHospitalIds.size >= 5) break;
          seenHospitalIds.add(d.hospitalId);
          recordLead({ hospitalId: d.hospitalId, leadType: "DoctorNameSearch", searchQuery: q });
        }
      }
    }, 800);

    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, specialtyId, filtered.length, usingAiResults, aiIntent, smartSearch.isPending, safetyCheck.isPending, emergency]);

  // ── Paginated page slice ─────────────────────────────────────────────────
  // When browsing unfiltered (no specialty chip, free-text query, GPS radius, or area narrowing
  // the results beyond the server's own city/state scoping), `filtered` is just every doctor
  // loaded so far — so the server's own `totalCount` (reported on the very first page, no extra
  // fetch needed) gives the true page count immediately instead of only counting whatever
  // background pages happen to have loaded in by now. Any client-only filter narrows the set in
  // a way the server total can't reflect, so those cases still fall back to counting `filtered`.
  const hasClientOnlyFilter = Boolean(todayOnly || specialtyId || query.trim() || coords || (city && area));
  const knownTotal = !hasClientOnlyFilter && serverTotalCount > filtered.length ? serverTotalCount : filtered.length;
  // Clamped (not raw `page`) so a filter change that shrinks the result set — or a page still
  // being fetched on-demand — never indexes past the end and silently renders an empty page;
  // the effect above corrects `page` itself right after.
  const pageCount = Math.max(1, Math.ceil(knownTotal / PAGE_SIZE));
  const clampedPage = Math.min(page, pageCount);
  const pageDoctors = useMemo(
    () => filtered.slice((clampedPage - 1) * PAGE_SIZE, clampedPage * PAGE_SIZE),
    [filtered, clampedPage]
  );

  // Jumping to a page (especially several pages down a long list) should return the visitor
  // to the top of the results, not leave them scrolled to wherever the old page 4 happened to
  // end — otherwise "Next" can land in the middle of nothing familiar on screen.
  function goToPage(p: number) {
    setPage(p);
    document.getElementById("doctors")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const problem = problemFor(specialtyId);
  const title =
    usingNameResults || (query.trim() && !specialtyId) ? query.trim()
    : problem && !city ? t(problem.titleKey)
    : specialtyName ?? t(filtered.some((d) => d.isAvailableToday) ? "directory.today" : "directory.heading");
  const rangeChoice = (
    <select value={radius} onChange={(e) => setRadius(Number(e.target.value))} aria-label={t("directory.radiusLabel")} className="h-11 rounded-[10px] border-[1.5px] border-dd-teal bg-white px-2 text-sm font-semibold text-dd-deep">
      {RADIUS_CHOICES.map((km) => <option key={km} value={km}>{t("directory.radiusWithin", { n: km })}</option>)}
    </select>
  );

  return (
    <section id="doctors" aria-label={t("directory.heading")} className="min-w-0 scroll-mt-20">
      <div className={cn("flex flex-col gap-2.5 md:mx-0 md:border-0 md:bg-transparent md:px-6 md:pb-0 md:pt-4 min-[1200px]:p-0", onBack ? "border-b border-dd-line bg-white pb-3 pl-1.5 pr-4 pt-2" : "px-4 pt-4")}>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-0.5">
            {onBack && (
              <button type="button" onClick={onBack} aria-label={t("results.back")} className="flex h-11 w-11 shrink-0 items-center justify-center md:hidden"><ChevronLeft className="h-6 w-6" aria-hidden="true" /></button>
            )}
            <div className="min-w-0">
              <h2 className={cn("font-display font-semibold leading-tight tracking-normal text-dd-ink md:text-xl", onBack ? "text-[19px]" : "text-base")}>{title}</h2>
              <p className={cn("text-[13px] text-dd-dim md:block md:text-sm", !onBack && "hidden")} role="status">
                {isLoading ? t("directory.loading") : t(filtered.length === 1 ? "directory.resultCountSingular" : "directory.resultCountPlural", { n: filtered.length })}
                {coords && <>{t("directory.from")} <LocationButton inline onChange={onNewPlace} /></>}
              </p>
            </div>
          </div>
          {coords && <div className="md:hidden">{rangeChoice}</div>}
        </div>
        <div className={cn("flex-wrap gap-2 md:flex", onBack ? "flex pl-2.5 md:pl-0" : "hidden")}>
          {MAP_ON && (
            <button type="button" aria-pressed={showMap} onClick={() => setShowMap((v) => !v)} className={cn("flex h-11 items-center gap-1.5 whitespace-nowrap rounded-[10px] border-[1.5px] border-dd-teal px-[11px] text-sm font-semibold text-dd-deep", showMap ? "bg-[#d5e9e6]" : "bg-white")}>
              <MapIcon className="h-[17px] w-[17px] text-dd-teal" aria-hidden="true" />
              {t(showMap ? "map.list" : "map.map")}
            </button>
          )}
          {coords && <div className="hidden md:block">{rangeChoice}</div>}
          <button type="button" aria-pressed={todayOnly} onClick={() => setTodayOnly((v) => !v)} className={chip(todayOnly)}>{t("booking.today")}</button>
          <button type="button" aria-pressed={lowFee} onClick={() => setLowFee((v) => !v)} className={chip(lowFee)}>{t("filter.lowFee")}</button>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 px-4 pb-4 pt-3 md:gap-3 md:px-6 md:pb-8 min-[1200px]:px-0">
        {!emergency && (
          <p className={cn("rounded-[10px] bg-[#fdf0ec] px-3 py-[9px] text-[13px] text-[#7a2413] md:block md:text-sm", !onBack && "hidden")}>
            {t("directory.urgent")} <a href="tel:112" className="whitespace-nowrap font-bold">{t("directory.call112")}</a>
          </p>
        )}
        {showMap && MAP_ON && <DoctorsMap doctors={filtered} point={coords ?? null} selected={onPin} onSelect={setOnPin} />}

        {/* ── Emergency warning: always above the results, whichever search path found it ── */}
        {emergency && <EmergencyBanner reasons={emergency.reasons} />}

        {/* ── AI-enhanced results hint ── */}
        {usingAiResults && !emergency && (
          <div className="text-sm text-dd-text">
            <span>
              {aiSpecialtyName
                ? t("directory.aiHintWithSpecialty", { specialty: aiSpecialtyName, query: query.trim() })
                : t("directory.aiHintGeneric", { query: query.trim() })}
            </span>
          </div>
        )}

        {/* ── The router's follow-up: age or specialty question, or a General Physician suggestion ── */}
        {aiIntent && !emergency && keywordFiltered.length === 0 && (aiIntent.clarify || aiIntent.decision === "abstain") && (
          <SearchFollowUp
            intent={aiIntent}
            pending={smartSearch.isPending}
            onAnswerAge={answerAge}
            onPickSpecialty={pickSpecialty}
            selectedSpecialtyId={aiIntent.specialtyId}
          />
        )}

        {generalInstead.length > 0 && !emergency && (
          <p className="rounded-[10px] border border-dd-line bg-white px-3 py-2.5 text-sm text-dd-ink" role="status">
            {t("directory.generalInstead")}
          </p>
        )}

        {/* ── Grid ── */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-16 text-dd-dim">
            <Loader2 className="w-10 h-10 animate-spin text-dd-teal mb-4" />
            <p className="text-base font-semibold">{t("directory.findingSpecialists")}</p>
          </div>
        ) : filtered.length === 0 && smartSearch.isPending ? (
          <div className="flex flex-col items-center justify-center py-16 text-dd-dim">
            <Loader2 className="w-8 h-8 animate-spin mb-4" />
            <p className="text-base font-semibold">{t("directory.lookingBroadly")}</p>
          </div>
        ) : filtered.length > 0 ? (
          <>
            <div className="flex flex-col gap-2.5 md:gap-3">
              {pageDoctors.map((doctor) => <DoctorCard key={doctor.id} doctor={doctor} />)}
            </div>

            {further && (
              <button type="button" onClick={() => setRadius(further.km)} className="min-h-[48px] rounded-xl border border-dashed border-dd-edge px-3 py-2 text-sm text-dd-ink">
                {t("directory.further", further)} <span className="font-semibold text-dd-teal underline underline-offset-[3px]">{t("directory.show")}</span>
              </button>
            )}

            {isFetchingNextPage && (
              <div className="flex items-center justify-center gap-2 py-4 text-dd-dim text-sm">
                <Loader2 className="w-4 h-4 animate-spin text-dd-teal" />
                {t("directory.loading")}
              </div>
            )}

            {/* ── Pagination ── */}
            {pageCount > 1 && (
              <nav aria-label="Doctor results pages" className="flex items-center justify-center gap-1.5 sm:gap-2 pt-2">
                <button
                  onClick={() => goToPage(Math.max(1, clampedPage - 1))}
                  disabled={clampedPage === 1}
                  aria-label="Previous page"
                  className="flex items-center justify-center h-11 w-11 rounded-[10px] border border-dd-edge bg-white text-dd-ink disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {paginationItems(clampedPage, pageCount).map((item, i) =>
                  item === "ellipsis" ? (
                    <span key={`e-${i}`} className="h-11 w-11 flex items-center justify-center text-dd-dim text-sm">
                      …
                    </span>
                  ) : (
                    <button
                      key={item}
                      onClick={() => goToPage(item)}
                      aria-current={item === clampedPage ? "page" : undefined}
                      className={cn(
                        "h-11 w-11 rounded-[10px] text-sm font-semibold",
                        item === clampedPage
                          ? "bg-dd-teal text-white"
                          : "border border-dd-edge bg-white text-dd-ink"
                      )}
                    >
                      {item}
                    </button>
                  )
                )}

                <button
                  onClick={() => goToPage(Math.min(pageCount, clampedPage + 1))}
                  disabled={clampedPage === pageCount}
                  aria-label="Next page"
                  className="flex items-center justify-center h-11 w-11 rounded-[10px] border border-dd-edge bg-white text-dd-ink disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </nav>
            )}
          </>
        ) : (
          <div className="rounded-[14px] border border-dd-line bg-white px-5 py-8 text-center">
            <h3 className="font-display text-lg font-semibold tracking-normal text-dd-ink">{t("directory.noMatch")}</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-dd-dim">{t("directory.noMatchDesc")}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {coords && radius < 200 && (
                <button type="button" onClick={() => setRadius(200)} className={WIDEN}>{t("directory.widen")}</button>
              )}
              {(city || coords) && (
                <button type="button" onClick={onAnywhere} className={WIDEN}>{t("directory.allPlaces")}</button>
              )}
            </div>
            <button type="button" onClick={openVita} className="mt-3 min-h-[44px] text-sm">
              {t("hero.notSure")} <span className="font-semibold text-dd-teal underline underline-offset-[3px]">{t("vita.askCta")}</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
