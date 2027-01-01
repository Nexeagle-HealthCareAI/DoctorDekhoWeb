import type { ReviewsResult } from "@/lib/api/hooks";
import { mapDoctors } from "@/lib/api/mappers";
import { easyhmsFetch } from "@/lib/api/server";
import type { DoctorsResponseDto, ReviewsResponseDto } from "@/lib/api/types";
import { doctors as mockDoctors, type Doctor } from "@/data/patient";
import { readingMinutes } from "@/lib/health-wiki/reading";
import { articlePath } from "@/lib/health-wiki/seo";
import { getPublishedArticles } from "@/lib/health-wiki/server";
import { articlesByDoctor } from "@/lib/health-wiki/writers";

// What the two pages about one doctor need from the server: the doctor's own page (/doctors/{slug}) and the quick
// profile in the booking (/doctors/{slug}/book).

// The card/directory grid shows an aggregate doctor.rating/reviewCount field (see
// mappers.ts), but that aggregate can drift from the real submitted reviews returned by
// /public/doctors/{id}/reviews — the same endpoint ReviewsSection queries client-side for
// the visible "Reviews (N)" header. Fetching it here too, server-side, lets the page's own
// AggregateRating JSON-LD match what a visitor (and a search-result rich snippet) actually
// sees on this page, instead of a possibly-stale aggregate number — see NEX-10's original
// review-count gate, which this replaces the source for.
export async function getLiveReviews(doctorId: string): Promise<{ rating: number; reviewCount: number; initial: ReviewsResult } | null> {
  try {
    const r = await easyhmsFetch<ReviewsResponseDto>(`/public/doctors/${encodeURIComponent(doctorId)}/reviews`);
    if (r.notConfigured || !r.data) return null;
    // reviews.length (not the DTO's own reviewCount field) — matches exactly what
    // ReviewsSection.tsx renders as "(N)" via the same endpoint, so JSON-LD and visible
    // content can never disagree.
    const reviews = r.data.reviews ?? [];
    // The same answer, in the shape ReviewsSection's own query returns, so the server HTML can show it too.
    return {
      rating: r.data.averageRating ?? 0,
      reviewCount: reviews.length,
      initial: { reviews, averageRating: r.data.averageRating ?? 0, reviewCount: r.data.reviewCount ?? 0, notConfigured: false },
    };
  } catch {
    return null;
  }
}

export async function getSimilarDoctors(doctor: Doctor): Promise<Doctor[]> {
  try {
    // pageSize=2000 — /public/doctors now defaults to 24 (paginated browsing UI); this needs
    // the whole directory to genuinely find same-specialty/same-city matches, not just
    // whichever 24 the API's default order happens to return. See server.ts's getAllDoctors.
    const result = await easyhmsFetch<DoctorsResponseDto>("/public/doctors?pageSize=2000");
    let allDoctors = mockDoctors;
    if (!result.notConfigured && result.data) {
      allDoctors = mapDoctors(result.data.doctors);
    }
    
    return allDoctors
      .filter((d) => d.id !== doctor.id && d.specialtyId === doctor.specialtyId && d.city === doctor.city)
      .slice(0, 3); // Get top 3
  } catch {
    return [];
  }
}

export interface DoctorArticle { slug: string; title: string; path: string; minutes: number; wrote: boolean }

/** The Health Wiki articles this doctor wrote or checked, newest first. Empty when they cannot be read: the doctor's page never fails because of the Health Wiki. */
export async function getDoctorArticles(doctorId: string): Promise<{ list: DoctorArticle[]; writerPath: string | null }> {
  try {
    const found = articlesByDoctor(await getPublishedArticles(), doctorId);
    const id = doctorId.toLowerCase();
    return {
      list: found.articles.map((a) => ({
        slug: a.slug, title: a.title, path: articlePath(a), minutes: readingMinutes(a.content),
        wrote: [a.author, ...(a.coAuthors ?? [])].some((p) => p?.doctorId?.toLowerCase() === id),
      })),
      writerPath: found.path,
    };
  } catch {
    return { list: [], writerPath: null };
  }
}
