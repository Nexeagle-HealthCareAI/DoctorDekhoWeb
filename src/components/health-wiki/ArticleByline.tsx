import { formatDate, qualificationLine, registrationLine, roleLine } from "@/lib/health-wiki/format";
import { readingLabel } from "@/lib/health-wiki/reading";
import type { HealthArticle } from "@/lib/health-wiki/types";
import Link from "next/link";
import { writerPath } from "@/lib/health-wiki/writers";
import type { ArticlePerson } from "@/lib/health-wiki/types";
import PersonAvatar from "./PersonAvatar";

/** The person's name, as a link to their public page when they have one. */
function PersonName({ person, inline }: { person: ArticlePerson; inline?: boolean }) {
  const path = writerPath(person);
  const cls = "font-bold text-dd-ink";
  // Inside a sentence ("With A and B"): the name alone, linked when the person has a page.
  if (inline) return path ? <Link href={path} className="font-semibold text-dd-ink underline decoration-dd-edge underline-offset-4 hover:text-dd-teal">{person.name}</Link> : <span className="font-semibold text-dd-ink">{person.name}</span>;
  return path
    ? <p className={cls}><Link href={path} className="underline decoration-dd-edge underline-offset-4 hover:text-dd-teal hover:decoration-dd-teal">{person.name}</Link></p>
    : <p className={cls}>{person.name}</p>;
}

const LABEL = "text-[13px] font-semibold text-dd-teal";

/**
 * Who stands behind the article, under its title.
 *  - MEDICAL with a verified reviewer: "Medically reviewed by", with qualification and registration number.
 *  - SECTOR UPDATE (or a medical article with no verified reviewer): a plain "Written by" line.
 *    The reviewer line never appears without a verified doctor behind it.
 */
export default function ArticleByline({ article, book = false }: { article: HealthArticle; /** A doctor can be booked at the foot of this page. */ book?: boolean }) {
  const { author, reviewer } = article;
  const reg = reviewer ? registrationLine(reviewer) : null;
  const showAuthorToo = !!author && !!reviewer && author.id !== reviewer.id;
  const reading = readingLabel(article.content);

  return (
    <div className="my-5 border-y border-dd-line py-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:flex-wrap sm:gap-x-9">
          {reviewer && (
            <div className="flex min-w-0 items-center gap-3">
              <PersonAvatar person={reviewer} size={52} />
              <div className="min-w-0">
                <p className={LABEL}>{author && !showAuthorToo ? "Written and medically reviewed by" : "Medically reviewed by"}</p>
                <PersonName person={reviewer} />
                <p className="break-words text-sm text-dd-dim">{qualificationLine(reviewer)}</p>
                {reg && <p className="break-words text-sm text-dd-dim">{reg}</p>}
              </div>
            </div>
          )}
          {author && (!reviewer || showAuthorToo) && (
            <div className="flex min-w-0 items-center gap-3">
              <PersonAvatar person={author} size={52} />
              <div className="min-w-0">
                <p className={LABEL}>Written by</p>
                <PersonName person={author} />
                <p className="text-sm text-dd-dim">{roleLine(author) || qualificationLine(author)}</p>
                {(article.coAuthors?.length ?? 0) > 0 && (
                  <p className="mt-1 text-sm text-dd-text">
                    With{" "}
                    {article.coAuthors!.map((p, i, all) => (
                      <span key={p.id} className="text-inherit">{i > 0 ? (i === all.length - 1 ? " and " : ", ") : ""}<PersonName person={p} inline /></span>
                    ))}
                  </p>
                )}
              </div>
            </div>
          )}
          {/* Written by the NexEagle team in the CMS (for example on behalf of the doctor who suggested the topic): no contributor to name. */}
          {!author && (
            <div className="min-w-0 self-center">
              <p className={LABEL}>Written by</p>
              <p className="font-bold text-dd-ink">The NexEagle Health Wiki team</p>
            </div>
          )}
        </div>
        {book && <a href="#see-a-doctor" className="flex h-11 items-center rounded-xl border-[1.5px] border-dd-teal bg-white px-4 font-semibold text-dd-deep">Book a visit</a>}
      </div>
      <p className="mt-3 text-sm text-dd-dim">Updated <time dateTime={article.updatedAt}>{formatDate(article.updatedAt)}</time>{reading && ` · ${reading}`}</p>
    </div>
  );
}
