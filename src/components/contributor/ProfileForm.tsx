"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowUpRight, BadgeCheck, Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { contributorApi } from "@/lib/contributor/client";
import { messageOf } from "@/lib/contributor/hooks";
import { IMAGE_ACCEPT, ImageProblem, prepareImage } from "@/lib/contributor/prepareImage";
import { BIO_MAX, isDoctorRole, type ContributorMe, type ProfileInput } from "@/lib/contributor/types";
import { initials } from "@/lib/health-wiki/format";
import { writerPath } from "@/lib/health-wiki/writers";
import { Banner, Field, card, input, primaryBtn, secondaryBtn } from "./ui";

interface Props {
  me: ContributorMe;
  /** An article of theirs is live, so their public page exists. */
  hasPublicPage: boolean;
}

type LinkKey = "linkedInUrl" | "orcidId" | "scholarUrl" | "websiteUrl";

const LINKS: { key: LinkKey; label: string; button: string; placeholder: string; hint: string }[] = [
  { key: "linkedInUrl", label: "LinkedIn", button: "LinkedIn", placeholder: "https://www.linkedin.com/in/your-name", hint: "The address of your LinkedIn profile." },
  { key: "orcidId", label: "ORCID iD", button: "ORCID", placeholder: "0000-0002-1825-0097", hint: "For researchers. The 16-character iD from orcid.org." },
  { key: "scholarUrl", label: "Google Scholar", button: "Google Scholar", placeholder: "https://scholar.google.com/citations?user=…", hint: "The address of your Google Scholar profile." },
  { key: "websiteUrl", label: "Website", button: "Website", placeholder: "https://", hint: "Your own page, or your hospital's or company's." },
];

// The server's message names the field that is wrong, so it can be shown under that field.
const fieldOf = (message: string): LinkKey | "bio" | "photo" | null =>
  /linkedin/i.test(message) ? "linkedInUrl" : /orcid/i.test(message) ? "orcidId" : /scholar/i.test(message) ? "scholarUrl" : /website/i.test(message) ? "websiteUrl" : /bio/i.test(message) ? "bio" : /photo/i.test(message) ? "photo" : null;

/** The person's public profile: photo, bio and links, with the card readers will see drawn beside the form as they type. */
export default function ProfileForm({ me, hasPublicPage }: Props) {
  const photoInput = useRef<HTMLInputElement>(null);
  const [photoUrl, setPhotoUrl] = useState(me.photoUrl ?? "");
  const [bio, setBio] = useState(me.bio ?? "");
  const [links, setLinks] = useState<Record<LinkKey, string>>({
    linkedInUrl: me.linkedInUrl ?? "", orcidId: me.orcidId ?? "", scholarUrl: me.scholarUrl ?? "", websiteUrl: me.websiteUrl ?? "",
  });
  const [photoBusy, setPhotoBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field: ReturnType<typeof fieldOf>; message: string } | null>(null);
  const [savedOnce, setSavedOnce] = useState(false);

  const doctor = isDoctorRole(me.role);
  const verified = me.status === "VERIFIED";
  const line = doctor ? [me.qualification, me.speciality].filter(Boolean).join(" • ") : [me.roleTitle, me.organisation].filter(Boolean).join(", ");
  const publicPath = writerPath({ id: me.id, name: me.fullName, kind: me.role === "HOSPITAL_DOCTOR" ? "HOSPITAL_DOCTOR" : me.role } as Parameters<typeof writerPath>[0]);
  const shownLinks = LINKS.filter((l) => links[l.key].trim());

  const pickPhoto = async (file: File | undefined) => {
    if (!file || photoBusy) return;
    setPhotoBusy(true);
    setError(null);
    try {
      setPhotoUrl(await contributorApi.uploadImage(await prepareImage(file)));
    } catch (e) {
      setError({ field: "photo", message: e instanceof ImageProblem ? e.message : messageOf(e) });
    } finally {
      setPhotoBusy(false);
    }
  };

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (bio.trim().length > BIO_MAX) return setError({ field: "bio", message: `Keep it under ${BIO_MAX.toLocaleString("en-IN")} characters.` });
    setBusy(true);
    setError(null);
    try {
      const payload: ProfileInput = { photoUrl: photoUrl.trim(), bio: bio.trim(), linkedInUrl: links.linkedInUrl.trim(), orcidId: links.orcidId.trim(), scholarUrl: links.scholarUrl.trim(), websiteUrl: links.websiteUrl.trim() };
      const saved = await contributorApi.updateProfile(payload);
      // Show each link as it was saved (the address tidied, an ORCID address shortened to its iD).
      setLinks({ linkedInUrl: saved.linkedInUrl ?? "", orcidId: saved.orcidId ?? "", scholarUrl: saved.scholarUrl ?? "", websiteUrl: saved.websiteUrl ?? "" });
      setSavedOnce(true);
      toast.success("Saved. Your public page shows the change within a few minutes.");
    } catch (e) {
      const message = messageOf(e);
      setError({ field: fieldOf(message), message });
    } finally {
      setBusy(false);
    }
  };

  const errorFor = (field: NonNullable<ReturnType<typeof fieldOf>>) => (error?.field === field ? error.message : undefined);

  return (
    <div className="grid gap-6 items-start xl:grid-cols-[minmax(0,1fr)_24rem] max-w-6xl">
      <form onSubmit={save} noValidate className={`${card} p-5 sm:p-8 space-y-6`}>
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => photoInput.current?.click()} disabled={photoBusy} aria-label="Choose a profile photo"
            className="w-20 h-20 rounded-full bg-slate-100 border-2 border-dashed border-slate-300 flex items-center justify-center overflow-hidden shrink-0 hover:border-brand-teal focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-teal">
            {photoBusy ? <Loader2 className="w-6 h-6 animate-spin text-slate-400" aria-hidden="true" />
              // eslint-disable-next-line @next/next/no-img-element
              : photoUrl ? <img src={photoUrl} alt="" className="w-full h-full object-cover" />
              : <Camera className="w-6 h-6 text-slate-400" aria-hidden="true" />}
          </button>
          <input ref={photoInput} type="file" accept={IMAGE_ACCEPT} hidden onChange={(e) => { void pickPhoto(e.target.files?.[0]); e.target.value = ""; }} />
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-800">Your photo</p>
            <p className="text-xs text-slate-500">A clear picture of your face. Big photos are made smaller for you.</p>
            <div className="flex gap-3 mt-1.5">
              <button type="button" className="text-sm font-bold text-brand-teal-ink hover:underline" onClick={() => photoInput.current?.click()}>{photoUrl ? "Change photo" : "Add a photo"}</button>
              {photoUrl && <button type="button" className="text-sm font-semibold text-slate-600 hover:underline" onClick={() => setPhotoUrl("")}>Remove</button>}
            </div>
            {errorFor("photo") && <p role="alert" className="text-xs font-medium text-red-600 mt-1">{errorFor("photo")}</p>}
          </div>
        </div>

        <Field label="About you" htmlFor="pf-bio" optional error={errorFor("bio")} hint={`What you do and what you write about, in a few lines. ${bio.trim().length.toLocaleString("en-IN")} of ${BIO_MAX.toLocaleString("en-IN")} characters.`}>
          <textarea id="pf-bio" rows={5} className={input} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="For example: I build hospital software for small hospitals in Bihar, and write about what works at the counter and on the ward." />
        </Field>

        <fieldset className="space-y-4">
          <legend className="text-sm font-bold text-slate-800">Where else readers can find you <span className="font-normal text-slate-400">(all optional)</span></legend>
          {!verified && <Banner tone="info">You can add these now. Readers see them once the NexEagle team has verified your profile.</Banner>}
          {LINKS.map((l) => (
            <Field key={l.key} label={l.label} htmlFor={`pf-${l.key}`} hint={l.hint} error={errorFor(l.key)}>
              <input id={`pf-${l.key}`} className={input} inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={300}
                value={links[l.key]} placeholder={l.placeholder} onChange={(e) => setLinks((p) => ({ ...p, [l.key]: e.target.value }))} />
            </Field>
          ))}
        </fieldset>

        {error && !error.field && <p role="alert" className="text-sm font-medium text-red-600">{error.message}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy || photoBusy} className={primaryBtn}>{busy ? "Saving…" : "Save"}</button>
          {hasPublicPage && publicPath && (
            <Link href={publicPath} target="_blank" className={secondaryBtn}>See my public page <ArrowUpRight className="w-4 h-4" aria-hidden="true" /></Link>
          )}
        </div>
        <p className="text-xs text-slate-500">Your name, {doctor ? "qualification and registration" : "job title and organisation"} come from your registration. To change them, contact the NexEagle team. Your mobile number is never shown.</p>
      </form>

      <aside aria-label="How readers see you" className="space-y-3 xl:sticky xl:top-6">
        <p className="text-sm font-bold text-slate-800">How readers see you</p>
        <div className={`${card} p-6`}>
          <div className="flex items-center gap-4">
            {photoUrl
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={photoUrl} alt="" className="w-16 h-16 rounded-full object-cover shrink-0" />
              : <div aria-hidden="true" className="w-16 h-16 rounded-full bg-brand-teal-ink text-white flex items-center justify-center font-display font-bold text-xl shrink-0">{initials(me.fullName || "?")}</div>}
            <div className="min-w-0">
              <p className="font-display text-lg font-extrabold text-slate-900 break-words">{me.fullName}</p>
              {line && <p className="text-sm text-slate-600">{line}</p>}
              {verified && <p className="inline-flex items-center gap-1 text-xs font-bold text-brand-teal-ink mt-1"><BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" /> {doctor ? "Registration verified" : "Verified by NexEagle"}</p>}
            </div>
          </div>
          <p className={`text-sm leading-relaxed mt-4 whitespace-pre-line ${bio.trim() ? "text-slate-700" : "text-slate-400"}`}>{bio.trim() || "A few lines about you will show here."}</p>
          {shownLinks.length > 0 && (
            <ul className="flex flex-wrap gap-2 mt-4 list-none p-0">
              {shownLinks.map((l) => <li key={l.key} className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700">{l.button}</li>)}
            </ul>
          )}
        </div>
        {!hasPublicPage && <p className="text-xs text-slate-500">Your public page opens when your first article is published. Until then this card is only shown here.</p>}
        {hasPublicPage && savedOnce && <p className="text-xs text-slate-500">Saved. The public page can take a few minutes to show the change.</p>}
      </aside>
    </div>
  );
}
