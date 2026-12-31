import { professionLabel } from "@/lib/health-wiki/kinds";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ArrowUpRight, BadgeCheck, CalendarCheck, ChevronRight } from "lucide-react";
import { uniqueDoctorSlugs } from "@/data/patient";
import { getAllDoctors } from "@/lib/api/server";
import { SITE_URL } from "@/lib/site";
import { formatDate, registrationLine } from "@/lib/health-wiki/format";
import { readingLabel } from "@/lib/health-wiki/reading";
import { articlePath, buildBreadcrumbJsonLd, jsonLdString } from "@/lib/health-wiki/seo";
import { getPublishedArticles } from "@/lib/health-wiki/server";
import { isDoctorKind, type ArticlePerson, type HealthArticle } from "@/lib/health-wiki/types";
import { collectWriters, findWriter, writerLine, writerLinks, writerPath, type Writer } from "@/lib/health-wiki/writers";
import PatientTopBar from "@/components/patient/PatientTopBar";
import PatientFooter from "@/components/patient/PatientFooter";
import PersonAvatar from "@/components/health-wiki/PersonAvatar";
import TypeBadge from "@/components/health-wiki/TypeBadge";
import ArticleShare from "@/components/health-wiki/ArticleShare";
import FollowWriter from "@/components/health-wiki/FollowWriter";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/openGraph";
import { clipAtWord, DESCRIPTION_MAX } from "@/lib/seo/titles";

// A writer's public page: who they are, their links, and everything they have written or reviewed on the Health Wiki.
// Built from the published articles, so a person has a page from their first published article and loses it with their last.

interface PageProps {
  params: { writer: string };
}

export const revalidate = 300;
export const dynamicParams = true;

export async function generateStaticParams() {
  try {
    return collectWriters(await getPublishedArticles()).flatMap((w) => {
      const path = writerPath(w.person);
      return path ? [{ writer: path.slice("/writers/".length) }] : [];
    });
  } catch {
    return [];
  }
}

const summaryOf = (w: Writer) => {
  const line = writerLine(w.person);
  const counts = [w.written.length ? `${w.written.length} ${w.written.length === 1 ? "article" : "articles"} written` : "", w.reviewed.length ? `${w.reviewed.length} reviewed` : ""].filter(Boolean).join(", ");
  return w.person.bio || `${w.person.name}${line ? `, ${line}` : ""}. ${counts} on the Doctor Dekho Health Wiki.`;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const found = findWriter(await getPublishedArticles(), params.writer);
  if (!found) return { title: "Not Found", robots: { index: false } };
  const { writer, path } = found;
  const line = writerLine(writer.person);
  const description = clipAtWord(summaryOf(writer), DESCRIPTION_MAX);
  return {
    title: `${writer.person.name}${line ? `, ${line.split(/[,•]/)[0].trim()}` : ""}`,
    description,
    alternates: { canonical: path },
    openGraph: { title: writer.person.name, description, url: path, type: "profile", images: writer.person.photoUrl ? [{ url: writer.person.photoUrl, alt: writer.person.name }] : DEFAULT_OG_IMAGES },
  };
}

/** The doctor's own Doctor Dekho page, where a patient books a visit. Null when this person is not in the doctor directory. */
async function doctorPageFor(p: ArticlePerson): Promise<string | null> {
  if (!p.doctorId) return null;
  try {
    const { doctors } = await getAllDoctors();
    const doctor = doctors.find((d) => d.id.toLowerCase() === p.doctorId!.toLowerCase());
    const slug = doctor ? uniqueDoctorSlugs(doctors).get(doctor.id) : null;
    return slug ? `/doctors/${slug}` : null;
  } catch {
    return null;
  }
}

function ArticleRow({ a }: { a: HealthArticle }) {
  return (
    <li className="border-b border-slate-100 last:border-0">
      <Link href={articlePath(a)} className="group flex flex-col gap-2 py-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-teal rounded-lg">
        <span><TypeBadge type={a.type} kind={a.kind} /></span>
        <span className="font-display text-lg sm:text-xl font-bold leading-snug text-slate-900 group-hover:text-brand-teal-ink transition-colors">{a.title}</span>
        {a.description && <span className="text-sm text-slate-600 leading-relaxed line-clamp-2">{a.description}</span>}
        <span className="text-sm text-slate-600">
          <time dateTime={a.publishedAt}>{formatDate(a.publishedAt)}</time>{readingLabel(a.content) ? ` · ${readingLabel(a.content)}` : ""}
        </span>
      </Link>
    </li>
  );
}

function Count({ n, label }: { n: number; label: string }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 px-6 py-5">
      <p className="font-display text-3xl font-bold text-slate-900 tabular-nums">{n.toLocaleString("en-IN")}</p>
      <p className="text-sm text-slate-600">{label}</p>
    </div>
  );
}

export default async function WriterPage({ params }: PageProps) {
  const found = findWriter(await getPublishedArticles(), params.writer);
  if (!found) notFound();
  const { writer, path } = found;
  // The name in the address is for reading: an old or mistyped one goes to the page's real address.
  if (`/writers/${params.writer.toLowerCase()}` !== path) permanentRedirect(path);

  const p = writer.person;
  const doctor = isDoctorKind(p.kind);
  const line = writerLine(p);
  const reg = doctor ? registrationLine(p) : null;
  const links = writerLinks(p);
  const doctorPage = await doctorPageFor(p);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@type": doctor ? "Physician" : "Person",
      name: p.name,
      url: `${SITE_URL}${path}`,
      ...(p.bio ? { description: p.bio } : {}),
      ...(p.photoUrl ? { image: p.photoUrl.startsWith("/") ? `${SITE_URL}${p.photoUrl}` : p.photoUrl } : {}),
      ...(!doctor && p.roleTitle ? { jobTitle: p.roleTitle } : {}),
      ...(p.organisation ? { worksFor: { "@type": "Organization", name: p.organisation } } : {}),
      ...(doctor && p.speciality ? { medicalSpecialty: p.speciality } : {}),
      ...(links.length ? { sameAs: links.map((l) => l.href) } : {}),
    },
  };
  const breadcrumbs = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Health Wiki", path: "/health" },
    { name: p.name, path },
  ]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbs) }} />
      <PatientTopBar wide />

      <main className="flex-1 pb-24">
        <div className="bg-white border-b border-slate-200">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Link href="/" className="hover:text-brand-teal shrink-0">Home</Link>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              <Link href="/health" className="hover:text-brand-teal whitespace-nowrap shrink-0">Health Wiki</Link>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="text-slate-800 truncate min-w-0" aria-current="page">{p.name}</span>
            </nav>
          </div>
        </div>

        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
          <section className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-10 flex flex-col sm:flex-row gap-6 sm:gap-8 items-start">
            <PersonAvatar person={p} size={112} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight break-words">{p.name}</h1>
                {p.profileVerified && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-teal-50 border border-teal-100 px-2.5 py-1 text-xs font-bold text-brand-teal-ink">
                    <BadgeCheck className="w-4 h-4" aria-hidden="true" /> {doctor ? "Registration verified" : "Verified by NexEagle"}
                  </span>
                )}
              </div>
              {line && <p className="text-base text-slate-700 mt-2">{line}</p>}
              {!doctor && professionLabel(p.profession) && <p className="text-sm font-semibold text-slate-500 mt-0.5">{professionLabel(p.profession)}</p>}
              {reg && <p className="text-sm text-slate-600 mt-0.5">{reg}</p>}
              {p.bio && <p className="text-base text-slate-700 leading-relaxed mt-4 max-w-2xl whitespace-pre-line">{p.bio}</p>}

              {links.length > 0 && (
                <ul className="flex flex-wrap gap-2 mt-5 list-none p-0" aria-label={`${p.name} elsewhere`}>
                  {links.map((l) => (
                    <li key={l.label}>
                      <a href={l.href} target="_blank" rel="me noopener noreferrer nofollow" className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 hover:border-brand-teal hover:text-brand-teal-ink transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-teal">
                        {l.label} <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex flex-wrap items-center gap-3 mt-6">
                {doctorPage && (
                  <Link href={doctorPage} className="inline-flex items-center gap-2 min-h-[48px] px-6 rounded-xl bg-brand-teal-ink text-white text-sm font-bold hover:opacity-90 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal">
                    <CalendarCheck className="w-4 h-4" aria-hidden="true" /> Book a visit
                  </Link>
                )}
                {writer.written.length > 0 && <FollowWriter writerId={p.id} name={p.name} />}
                <ArticleShare path={path} title={`${p.name} on the Doctor Dekho Health Wiki`} label="Share this page" />
              </div>
            </div>
          </section>

          <section aria-label="Numbers" className="grid grid-cols-2 gap-4 max-w-md">
            <Count n={writer.written.length} label={writer.written.length === 1 ? "Article written" : "Articles written"} />
            {doctor && <Count n={writer.reviewed.length} label={writer.reviewed.length === 1 ? "Article reviewed" : "Articles reviewed"} />}
          </section>

          {writer.written.length > 0 && (
            <section aria-labelledby="written-heading" className="bg-white rounded-3xl border border-slate-200/80 shadow-sm px-6 sm:px-10 py-6 sm:py-8">
              <h2 id="written-heading" className="font-display text-xl font-extrabold text-slate-900">Articles</h2>
              <ul className="list-none p-0 m-0">{writer.written.map((a) => <ArticleRow key={a.slug} a={a} />)}</ul>
            </section>
          )}

          {writer.reviewed.length > 0 && (
            <section aria-labelledby="reviewed-heading" className="bg-white rounded-3xl border border-slate-200/80 shadow-sm px-6 sm:px-10 py-6 sm:py-8">
              <h2 id="reviewed-heading" className="font-display text-xl font-extrabold text-slate-900">Medically reviewed by {p.name}</h2>
              <ul className="list-none p-0 m-0">{writer.reviewed.map((a) => <ArticleRow key={a.slug} a={a} />)}</ul>
            </section>
          )}
        </div>
      </main>

      <PatientFooter />
    </div>
  );
}
