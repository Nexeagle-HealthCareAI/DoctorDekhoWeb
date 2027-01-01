import { professionLabel } from "@/lib/health-wiki/kinds";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { uniqueDoctorSlugs } from "@/data/patient";
import { getAllDoctors } from "@/lib/api/server";
import { SITE_URL } from "@/lib/site";
import { registrationLine } from "@/lib/health-wiki/format";
import { jsonLdString } from "@/lib/health-wiki/seo";
import { getPublishedArticles } from "@/lib/health-wiki/server";
import { isDoctorKind, type ArticlePerson, type HealthArticle } from "@/lib/health-wiki/types";
import { collectWriters, findWriter, writerLine, writerLinks, writerPath, type Writer } from "@/lib/health-wiki/writers";
import PersonAvatar from "@/components/health-wiki/PersonAvatar";
import ArticleCard from "@/components/health-wiki/ArticleCard";
import WikiFrame, { WIKI_H2, WIKI_TITLE } from "@/components/health-wiki/WikiFrame";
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

function Articles({ id, title, list }: { id: string; title: string; list: HealthArticle[] }) {
  if (list.length === 0) return null;
  return (
    <section aria-labelledby={id} className="mt-10">
      <h2 id={id} className={`${WIKI_H2} mb-3.5`}>{title}</h2>
      <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">{list.map((a) => <li key={a.slug} className="flex min-w-0"><ArticleCard article={a} /></li>)}</ul>
    </section>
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
  const facts = [
    writer.written.length > 0 && `${writer.written.length} ${writer.written.length === 1 ? "article" : "articles"} written`,
    doctor && writer.reviewed.length > 0 && `${writer.reviewed.length} ${writer.reviewed.length === 1 ? "article" : "articles"} checked`,
  ].filter(Boolean).join(" · ");

  return (
    <WikiFrame crumbs={[{ name: "Home", path: "/" }, { name: "Health Wiki", path: "/health" }, { name: p.name, path }]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <section className="mt-2 flex flex-col items-start gap-5 sm:flex-row sm:gap-7">
        <PersonAvatar person={p} size={120} />
        <div className="min-w-0 flex-1">
          <h1 className={WIKI_TITLE}>{p.name}</h1>
          {line && <p className="mt-2 text-lg text-dd-teal">{line}</p>}
          {!doctor && professionLabel(p.profession) && <p className="text-dd-dim">{professionLabel(p.profession)}</p>}
          {reg && <p className="text-dd-dim">{reg}</p>}
          {p.profileVerified && <p className="text-dd-dim">{doctor ? "Registration verified" : "Verified by NexEagle"}</p>}
          {facts && <p className="mt-1 font-semibold text-dd-ink">{facts}</p>}
          {p.bio && <p className="mt-3.5 max-w-[42em] whitespace-pre-line text-dd-text">{p.bio}</p>}
          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            {doctorPage && <Link href={doctorPage} className="flex h-[52px] items-center rounded-xl bg-dd-teal px-6 font-bold text-white">Book a visit</Link>}
            {writer.written.length > 0 && <FollowWriter writerId={p.id} name={p.name} />}
          </div>
          {links.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-x-5" aria-label={`${p.name} elsewhere`}>
              {links.map((l) => <li key={l.label}><a href={l.href} target="_blank" rel="me noopener noreferrer nofollow" className="flex min-h-[44px] items-center font-semibold text-dd-teal underline underline-offset-[3px]">{l.label}</a></li>)}
            </ul>
          )}
          <div className="mt-3"><ArticleShare path={path} title={`${p.name} on the Doctor Dekho Health Wiki`} label="Share this page" /></div>
        </div>
      </section>
      <Articles id="written-heading" title="Articles" list={writer.written} />
      <Articles id="reviewed-heading" title={`Checked by ${p.name}`} list={writer.reviewed} />
    </WikiFrame>
  );
}
