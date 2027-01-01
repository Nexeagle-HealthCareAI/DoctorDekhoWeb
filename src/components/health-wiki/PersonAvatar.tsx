import { initials } from "@/lib/health-wiki/format";
import type { ArticlePerson } from "@/lib/health-wiki/types";

/** Photo when we have one, otherwise initials, as on the doctor cards. */
export default function PersonAvatar({ person, size = 48 }: { person: ArticlePerson; size?: number }) {
  const style = { width: size, height: size };
  if (person.photoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={person.photoUrl} alt="" width={size} height={size} style={style} className="shrink-0 rounded-[10px] bg-dd-tint object-cover object-top" />;
  }
  return (
    <div
      aria-hidden="true"
      style={{ ...style, fontSize: size * 0.36 }}
      className="flex shrink-0 items-center justify-center rounded-[10px] bg-dd-tint font-display font-bold text-dd-ink"
    >
      {initials(person.name)}
    </div>
  );
}
