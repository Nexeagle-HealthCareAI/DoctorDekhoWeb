import DoctorArticles from "@/components/health-wiki/DoctorArticles";
import { placeLabel } from "@/lib/seo/placeAliases";
import { placeSpellings } from "@/lib/seo/keywords";
import { SITE_URL } from "@/lib/site";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getPageText, withPageText } from "@/lib/cms/site";
import DoctorDetailClient from "@/components/patient/DoctorDetailClient";
import CmsPageTextSection from "@/components/patient/CmsPageTextSection";
import UnclaimedDoctorView from "@/components/patient/unclaimed/UnclaimedDoctorView";
import { getPartnerAlternatives, getUnclaimedDoctor, type UnclaimedDoctor } from "@/lib/api/unclaimed";
import Link from "next/link";
import { getDoctorById, getDoctorQrCodeDataUrl, easyhmsFetch } from "@/lib/api/server";
import { canonicalSlugFor, lookupDoctorSlug } from "@/lib/api/doctorSlugs";
import { mapDoctors } from "@/lib/api/mappers";
import { buildDoctorFaq, doctorFaqSchema, doctorWebPageSchema } from "@/lib/seo/doctorFaq";
import { jsonLdString } from "@/lib/health-wiki/seo";
import { hospitalEntityFields, hospitalMapUrl, physicianEntityFields } from "@/lib/seo/doctorEntity";
import type { DoctorsResponseDto, ReviewsResponseDto } from "@/lib/api/types";
import type { ReviewsResult } from "@/lib/api/hooks";
import { doctorDescription } from "@/lib/seo/titles";
import {
  doctors as mockDoctors,
  isLegacyDoctorSlug,
  parseDoctorIdFromSlug,
  uniqueDoctorSlugs,
  cityId,
  type Doctor,
} from "@/data/patient";

// The card/directory grid shows an aggregate doctor.rating/reviewCount field (see
// mappers.ts), but that aggregate can drift from the real submitted reviews returned by
// /public/doctors/{id}/reviews — the same endpoint ReviewsSection queries client-side for
// the visible "Reviews (N)" header. Fetching it here too, server-side, lets the page's own
// AggregateRating JSON-LD match what a visitor (and a search-result rich snippet) actually
// sees on this page, instead of a possibly-stale aggregate number — see NEX-10's original
// review-count gate, which this replaces the source for.
async function getLiveReviews(doctorId: string): Promise<{ rating: number; reviewCount: number; initial: ReviewsResult } | null> {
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

interface PageProps {
  params: { doctorSlug: string };
}

async function getSimilarDoctors(doctor: Doctor): Promise<Doctor[]> {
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

export async function generateStaticParams() {
  let slugs: string[] = [];
  try {
    // pageSize=2000 — without this, the new default (24) would silently truncate which
    // doctor profile pages get statically generated as the real directory grows past one
    // page of results. See server.ts's getAllDoctors / getDoctorById for the same fix.
    const result = await easyhmsFetch<DoctorsResponseDto>("/public/doctors?pageSize=2000");
    if (result.notConfigured || !result.data) {
      slugs = Array.from(uniqueDoctorSlugs(mockDoctors).values());
    } else {
      const doctors = mapDoctors(result.data.doctors);
      slugs = Array.from(uniqueDoctorSlugs(doctors).values());
    }
  } catch {
    // If the API fails at build time, gracefully fall back to empty
    // and let Next.js generate pages dynamically on-demand.
  }
  
  return slugs.map((slug) => ({
    doctorSlug: slug,
  }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const found = await lookupDoctorSlug(params.doctorSlug);
  if (found?.kind === "ambiguous") {
    return { title: { absolute: "Choose a doctor | Doctor Dekho" }, robots: { index: false, follow: true } };
  }
  const doctor = found?.doctor;
  if (!doctor) {
    // An unclaimed doctor's address still ends in "--id"; a clean slug that matches no doctor is simply not found.
    if (isLegacyDoctorSlug(params.doctorSlug)) {
      const unclaimed = await getUnclaimedDoctor(parseDoctorIdFromSlug(params.doctorSlug));
      if (unclaimed && "id" in unclaimed) return unclaimedMetadata(unclaimed);
    }
    return { title: "Doctor not found", robots: { index: false, follow: true } };
  }
  const place = [doctor.hospitalName, doctor.city].filter(Boolean).join(", ");
  // The description names the town both ways ("Purnea (Purnia)"); the title keeps the plain city to stay short.
  const descPlace = [doctor.hospitalName, doctor.city ? placeLabel(doctor.city) : ""].filter(Boolean).join(", ");
  // Absolute: the layout's "%s | NexEagle" template would otherwise stack a second suffix on
  // top of "Doctor Dekho" here, pushing longer name/specialty combinations well past 60-70
  // chars and into Google's truncation range. Brand is included directly instead.
  const title = `${doctor.name} — ${doctor.specialty}${place ? ` in ${doctor.city}` : ""} | Doctor Dekho`;
  const description = doctorDescription({
    name: doctor.name,
    qualifications: doctor.qualifications,
    specialty: doctor.specialty,
    experienceYears: doctor.experienceYears,
    place: descPlace,
    town: doctor.city ? placeLabel(doctor.city) : "",
    city: doctor.city,
  });
  const canonicalSlug = found.canonical;
  // Omit &rating entirely when there's no rating yet, rather than appending an empty value
  // (`&rating=`) — a dangling empty query param served no purpose and just left every unrated
  // doctor's OG image URL looking malformed.
  const ogImageParams = new URLSearchParams({ title: doctor.name, subtitle: doctor.specialty });
  if (doctor.rating) ogImageParams.set("rating", doctor.rating.toString());
  const ogImageUrl = `${SITE_URL}/api/og?${ogImageParams.toString()}`;

  const meta: Metadata = {
    title: { absolute: title },
    description,
    // Doctor pages don't need the root layout's site-wide keyword list (which includes
    // "pathology lab near me" — irrelevant here); override with terms specific to this doctor.
    keywords: [doctor.name, doctor.specialty, ...(doctor.city ? placeSpellings(doctor.city) : []), ...(doctor.city ? placeSpellings(doctor.city).map((c) => `${doctor.name} ${c}`) : []), `${doctor.specialty} near me`, `book appointment ${doctor.specialty.toLowerCase()}`].filter(Boolean),
    alternates: { canonical: `/doctors/${canonicalSlug}` },
    openGraph: {
      title,
      description,
      url: `/doctors/${canonicalSlug}`,
      type: "profile",
      images: [{ url: ogImageUrl, width: 1200, height: 630 }]
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl]
    },
  };
  return withPageText(meta, await getPageText(`/doctors/${canonicalSlug}`));
}

/** An unclaimed doctor's page title and description: "appointment by request", never "book" or "best". */
function unclaimedMetadata(d: UnclaimedDoctor): Metadata {
  const city = d.chambers[0]?.clinic.city;
  const title = `${d.name}${d.specialty ? ` — ${d.specialty}` : ""}${city ? ` in ${city}` : ""} | Doctor Dekho`;
  const description = [
    d.name,
    d.qualifications ? ` (${d.qualifications})` : "",
    d.specialty ? `, ${d.specialty}` : "",
    d.chambers[0] ? ` at ${d.chambers[0].clinic.name}${city ? `, ${placeLabel(city)}` : ""}` : "",
    ". OPD days and timings, directions, and appointment by request.",
  ].join("");
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `/doctors/${d.slug}` },
    openGraph: { title, description, url: `/doctors/${d.slug}`, type: "profile" },
  };
}

async function UnclaimedDoctorPage({ id, slug }: { id: string; slug: string }) {
  const found = await getUnclaimedDoctor(id);
  if (!found) notFound();
  // Joined 1HMS: the old address moves for good to the partner page, so links and search rankings carry over.
  if (!("id" in found)) {
    const { doctor: partner } = await getDoctorById(found.claimedDoctorId);
    if (!partner) notFound();
    permanentRedirect(`/doctors/${await canonicalSlugFor(partner)}`);
  }
  const doctor = found;
  if (slug !== doctor.slug) permanentRedirect(`/doctors/${doctor.slug}`);

  const partner = (await getPartnerAlternatives(doctor.id))[0] ?? null;
  const partnerDoctor = partner ? (await getDoctorById(partner.doctorId)).doctor : null;
  const first = doctor.chambers[0];
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Physician",
    name: doctor.name,
    medicalSpecialty: doctor.specialty ?? undefined,
    ...(first ? {
      worksFor: {
        "@type": "MedicalClinic",
        name: first.clinic.name,
        telephone: first.clinic.receptionPhone ?? undefined,
        address: { "@type": "PostalAddress", streetAddress: first.clinic.address ?? undefined, addressLocality: first.clinic.city, addressRegion: first.clinic.state ?? undefined, addressCountry: "IN" },
        ...(first.clinic.latitude != null && first.clinic.longitude != null
          ? { geo: { "@type": "GeoCoordinates", latitude: String(first.clinic.latitude), longitude: String(first.clinic.longitude) } } : {}),
      },
    } : {}),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <UnclaimedDoctorView doctor={doctor} partner={partnerDoctor ? partner : null} partnerHref={partnerDoctor ? `/doctors/${await canonicalSlugFor(partnerDoctor)}` : null} />
    </>
  );
}

/** Two doctors share a name, speciality and town, so this address cannot say which one is meant. */
function ChooseDoctor({ options }: { options: { doctor: Doctor; slug: string }[] }) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="font-display text-2xl font-extrabold text-slate-900">Which doctor?</h1>
      <p className="mt-2 text-sm text-slate-600">More than one doctor goes by this name here. Choose the one you want.</p>
      <ul className="mt-6 flex flex-col gap-3">
        {options.map(({ doctor, slug }) => (
          <li key={doctor.id}>
            <Link href={`/doctors/${slug}`} className="block rounded-2xl border border-slate-200 p-4 hover:border-slate-900">
              <span className="font-bold text-slate-900">{doctor.name}</span>
              <span className="block text-sm text-slate-600">{[doctor.specialty, doctor.hospitalName, doctor.city].filter(Boolean).join(" · ")}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}

export default async function DoctorDetailPage({ params }: PageProps) {
  const found = await lookupDoctorSlug(params.doctorSlug);
  if (found?.kind === "ambiguous") return <ChooseDoctor options={found.doctors} />;
  if (!found) {
    if (!isLegacyDoctorSlug(params.doctorSlug)) notFound();
    return <UnclaimedDoctorPage id={parseDoctorIdFromSlug(params.doctorSlug)} slug={params.doctorSlug} />;
  }
  const { doctor, canonical: canonicalSlug } = found;
  // An old "words--id" address, or any other spelling of this doctor's address, moves for good to the clean slug.
  if (params.doctorSlug !== canonicalSlug) permanentRedirect(`/doctors/${canonicalSlug}`);

  const similarDoctors = await getSimilarDoctors(doctor);
  const whatsAppQrCodeDataUrl = await getDoctorQrCodeDataUrl(doctor.id);
  const liveReviews = await getLiveReviews(doctor.id);
  // Text applied for this page in the CMS (Marketing → Manage Website → Pages): intro, questions, Hindi intro, related links.
  const pageText = await getPageText(`/doctors/${canonicalSlug}`);

  const locationLine =
    [doctor.hospitalName, doctor.city].filter(Boolean).join(", ") || doctor.clinic;

  const pageUrl = `${SITE_URL}/doctors/${canonicalSlug}`;
  const physicianId = `${pageUrl}#physician`;
  const faqs = buildDoctorFaq(doctor);

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Physician",
    "@id": physicianId,
    ...physicianEntityFields(doctor, pageUrl),
    name: doctor.name,
    description: doctor.about || undefined,
    image: doctor.photo || undefined,
    medicalSpecialty: doctor.specialty,
    ...(doctor.qualifications
      ? {
          hasCredential: doctor.qualifications.split(",").map((q) => ({
            "@type": "EducationalOccupationalCredential",
            credentialCategory: q.trim(),
          })),
        }
      : {}),
    ...(doctor.hospitalName
      ? {
          worksFor: {
            "@type": "MedicalOrganization",
            ...hospitalEntityFields(doctor, SITE_URL),
            name: doctor.hospitalName,
            address: {
              "@type": "PostalAddress",
              streetAddress: doctor.address || undefined,
              addressLocality: doctor.city || undefined,
              addressRegion: doctor.state || undefined,
              postalCode: doctor.pincode || undefined,
              addressCountry: "IN",
            },
            ...(doctor.latitude && doctor.longitude ? {
              location: {
                "@type": "Place",
                hasMap: hospitalMapUrl(doctor) ?? undefined,
                geo: {
                  "@type": "GeoCoordinates",
                  latitude: doctor.latitude.toString(),
                  longitude: doctor.longitude.toString()
                }
              }
            } : {})
          },
        }
      : {}),
    // NEX-10: 5+ genuine reviews required before publishing AggregateRating —
    // a handful of reviews reads as statistically meaningless (or manipulated)
    // to both Google's guidelines and a skeptical patient. Sourced from
    // liveReviews (the same /reviews endpoint ReviewsSection renders as the
    // visible "Reviews (N)" header), NOT doctor.rating/reviewCount — that
    // aggregate field can drift out of sync with real submitted reviews, which
    // previously made this markup disagree with the page's own visible content
    // (a review-snippet guideline violation).
    ...(liveReviews && liveReviews.rating && liveReviews.reviewCount >= 5
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: liveReviews.rating.toString(),
            reviewCount: liveReviews.reviewCount.toString(),
          },
        }
      : {}),
  };

  // Same canonical-id requirement as the "View all" link in DoctorDetailClient.tsx — a
  // bare lowercased city name isn't a valid /specialties/{specialty}/{city} id (city
  // names collide across states), so only link here when it resolves to a real page.
  const doctorCityId = doctor.city && doctor.state ? cityId(doctor.city, doctor.state) : undefined;
  const breadcrumbCityHref = doctorCityId ? `${SITE_URL}/specialties/general/${doctorCityId}` : null;

  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Home",
        "item": SITE_URL
      },
      ...(doctor.city && breadcrumbCityHref ? [{
        "@type": "ListItem",
        "position": 2,
        "name": `Doctors in ${doctor.city}`,
        "item": breadcrumbCityHref
      }] : []),
      {
        "@type": "ListItem",
        "position": doctor.city && breadcrumbCityHref ? 3 : 2,
        "name": doctor.name,
        "item": `${SITE_URL}/doctors/${canonicalSlug}`
      }
    ]
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }}
      />
      {/* One FAQPage per page: when the CMS gives questions, CmsPageTextSection carries the FAQPage markup instead. */}
      {!pageText?.faq?.length && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(doctorFaqSchema(faqs)) }} />
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdString(
            doctorWebPageSchema({
              url: pageUrl,
              name: `${doctor.name} — ${doctor.specialty}${doctor.city ? ` in ${doctor.city}` : ""}`,
              physicianId,
              siteUrl: SITE_URL,
            })
          ),
        }}
      />
      <DoctorDetailClient
        doctor={doctor}
        faqs={faqs}
        similarDoctors={similarDoctors}
        canonicalSlug={canonicalSlug}
        locationLine={locationLine}
        whatsAppQrCodeDataUrl={whatsAppQrCodeDataUrl}
        initialReviews={liveReviews?.initial}
        cmsText={<><DoctorArticles doctorId={doctor.id} doctorName={doctor.name} /><CmsPageTextSection text={pageText} /></>}
      />
    </>
  );
}
