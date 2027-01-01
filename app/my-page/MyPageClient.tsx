"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import OtpStep from "@/components/contributor/OtpStep";
import DoctorPhoto from "@/components/patient/DoctorPhoto";
import PatientFooter from "@/components/patient/PatientFooter";
import PatientTopBar from "@/components/patient/PatientTopBar";
import { uniqueDoctorSlugs, type Doctor } from "@/data/patient";
import { useDoctorReviews, useDoctors } from "@/lib/api/hooks";
import { ApiError, contributorApi } from "@/lib/contributor/client";
import { isDoctorRole, type ArticleListResponse, type ContributorMe, type WriterStats } from "@/lib/contributor/types";
import { doctorForPerson, pageGaps } from "@/lib/myPage";
import { SITE_URL, WHATSAPP_BUSINESS_NUMBER } from "@/lib/site";

const BOX = "rounded-[14px] border border-dd-line bg-white px-4 pt-4";
const H2 = "font-sans text-[17px] font-bold leading-snug tracking-normal text-dd-ink";
const BUTTON = "flex h-11 shrink-0 items-center rounded-xl border-[1.5px] border-dd-teal bg-white px-4 text-sm font-semibold text-dd-ink";
const LINK = "inline-flex min-h-[44px] items-center font-semibold text-dd-teal underline underline-offset-[3px]";
const team = (text: string) => `https://wa.me/${WHATSAPP_BUSINESS_NUMBER}?text=${encodeURIComponent(text)}`;
const out = { target: "_blank", rel: "noopener noreferrer" } as const;

function Row({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-3 border-t border-dd-line py-2.5">
      <span className="min-w-0 text-dd-ink"><span className="block font-bold text-inherit">{title}</span><span className="block text-sm text-dd-dim">{sub}</span></span>
      {children}
    </li>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-dd-ground text-[15px] leading-[1.4] text-dd-ink">
      <PatientTopBar showBackButton />
      <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-5 md:py-7">{children}</main>
      <PatientFooter />
    </div>
  );
}

function Title({ children }: { children: ReactNode }) {
  return <h1 className="font-display text-[22px] font-bold leading-tight tracking-[-0.02em] md:text-[26px]">{children}</h1>;
}

type Who = ContributorMe | "signed-out" | "unknown" | { failed: string } | null;

export default function MyPageClient({ known, signInOpen }: { known: Record<string, string>; signInOpen: boolean }) {
  const [who, setWho] = useState<Who>(null);
  const directory = useDoctors();

  const load = () => {
    setWho(null);
    contributorApi.me().then((m) => setWho(m.status === "INVITED" ? "unknown" : m))
      .catch((e: unknown) => setWho(e instanceof ApiError && e.status === 401 ? "signed-out" : { failed: e instanceof Error ? e.message : "Something went wrong. Try again." }));
  };
  useEffect(() => { if (signInOpen) load(); }, [signInOpen]);

  const signOut = async () => { await contributorApi.logout().catch(() => undefined); setWho("signed-out"); };

  if (!signInOpen) return <Shell><Title>Your page</Title><p className="mt-2 text-dd-text">Sign-in for doctors is not open yet.</p></Shell>;
  if (who === null) return <Shell><Title>Your page</Title><p role="status" className="mt-2 text-dd-dim">Loading…</p></Shell>;
  if (who === "signed-out") {
    return (
      <Shell>
        <div className="mb-5"><Title>See how your page is doing</Title><p className="mt-2 text-dd-text">For doctors on Doctor Dekho. Use the WhatsApp number your hospital has for you.</p></div>
        <OtpStep title="Doctor sign in" onVerified={(fresh) => (fresh ? setWho("unknown") : load())} />
        <p className="mt-5 text-center">Your number is not accepted? <a href={team("I am a doctor on Doctor Dekho. Please link this number to my page. My name and hospital are: ")} {...out} className={LINK}>Ask us to link it</a></p>
        <p className="text-center">New here? <Link href="/join" className={LINK}>Make your page</Link></p>
      </Shell>
    );
  }
  if (who === "unknown") {
    return (
      <Shell>
        <Title>We do not know this number yet</Title>
        <p className="mt-2 text-dd-text">It is not linked to a doctor on Doctor Dekho. If you are already listed, ask us to link it. If you are new, make your page first.</p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <a href={team("I am a doctor on Doctor Dekho. Please link this number to my page. My name and hospital are: ")} {...out} className={BUTTON}>Link my number</a>
          <Link href="/join" className={BUTTON}>Make your page</Link>
          <button type="button" onClick={signOut} className={BUTTON}>Use another number</button>
        </div>
      </Shell>
    );
  }
  if ("failed" in who) return <Shell><Title>Your page</Title><p role="alert" className="mt-2 text-dd-text">{who.failed}</p><button type="button" onClick={load} className={`${BUTTON} mt-4`}>Try again</button></Shell>;
  if (!isDoctorRole(who.role)) {
    return <Shell><Title>This page is for doctors</Title><p className="mt-2 text-dd-text">You are signed in as a Health Wiki writer. Your work is in the writers&apos; area.</p><div className="mt-4 flex flex-wrap gap-2.5"><Link href="/contribute" className={BUTTON}>Go to my articles</Link><button type="button" onClick={signOut} className={BUTTON}>Sign out</button></div></Shell>;
  }

  const doctors = directory.data?.doctors ?? [];
  const doctor = doctorForPerson(who, doctors, known);
  if (!doctor) {
    if (directory.isLoading) return <Shell><Title>{who.fullName}</Title><p role="status" className="mt-2 text-dd-dim">Loading…</p></Shell>;
    return (
      <Shell>
        <Title>{who.fullName}</Title>
        <p className="mt-2 text-dd-text">{directory.isError ? "The list of doctors could not be opened. Try again in a moment." : "You are signed in, but we could not match you to one page on Doctor Dekho."}</p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          {directory.isError ? <button type="button" onClick={() => void directory.refetch()} className={BUTTON}>Try again</button>
            : <><a href={team(`I am ${who.fullName}. Please link my sign-in to my page on Doctor Dekho. My hospital is: `)} {...out} className={BUTTON}>Link my page</a><Link href="/join" className={BUTTON}>Make your page</Link></>}
          <button type="button" onClick={signOut} className={BUTTON}>Sign out</button>
        </div>
      </Shell>
    );
  }
  return <View me={who} doctor={doctor} slug={uniqueDoctorSlugs(doctors).get(doctor.id) ?? ""} onSignOut={signOut} />;
}

function View({ me, doctor, slug, onSignOut }: { me: ContributorMe; doctor: Doctor; slug: string; onSignOut: () => void }) {
  const [stats, setStats] = useState<WriterStats | null>(null);
  const [lists, setLists] = useState<ArticleListResponse | null>(null);
  const [waiting, setWaiting] = useState(0);
  const reviews = useDoctorReviews(doctor.id).data;

  // Extras: when one cannot be read, its part is simply not shown.
  useEffect(() => {
    let alive = true;
    contributorApi.stats(7).then((s) => { if (alive) setStats(s); }).catch(() => undefined);
    contributorApi.articles().then((l) => { if (alive) setLists(l); }).catch(() => undefined);
    contributorApi.readerComments().then((c) => { if (alive) setWaiting(c.waiting ?? 0); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);

  const page = `/doctors/${slug}`;
  const gaps = pageGaps(doctor);
  const toReview = lists?.pending.length ?? 0;
  const neverWrote = lists !== null && lists.published.length === 0 && lists.drafts.length === 0;
  const rated = doctor.rating !== undefined && !!doctor.reviewCount;
  const said = (reviews?.reviews ?? []).filter((r) => r.comment?.trim()).slice(0, 3);
  const numbers = [
    stats && stats.articles.length > 0 && { n: stats.periodViews.toLocaleString("en-IN"), label: "read your guides this week" },
    rated && { n: doctor.rating!.toFixed(1), label: "rating, out of 5" },
    rated && { n: String(doctor.reviewCount), label: doctor.reviewCount === 1 ? "patient rated you" : "patients rated you" },
  ].filter((x): x is { n: string; label: string } => !!x);
  const ask = (text: string) => team(`I am ${doctor.name}${doctor.hospitalName ? `, ${doctor.hospitalName}` : ""}. ${text}`);

  return (
    <Shell>
      <div className="flex items-center gap-3">
        <DoctorPhoto photo={doctor.photo} name={doctor.name} initials={doctor.initials} gradient="" size={72} imageClassName="h-[72px] w-16 shrink-0 rounded-[10px] bg-dd-tint object-cover object-top" fallbackClassName="flex h-[72px] w-16 shrink-0 items-center justify-center rounded-[10px] bg-dd-tint font-display text-xl font-bold text-dd-ink" />
        <div className="min-w-0"><Title>{doctor.name}</Title><Link href={page} className={LINK}>See my page</Link></div>
      </div>

      <div className="mt-4 flex flex-col gap-3.5">
        <section className={`${BOX} pb-4`}>
          <h2 className={H2}>How you are doing</h2>
          {numbers.length > 0 ? (
            <dl className="mt-2 grid grid-cols-3 gap-2">
              {numbers.map((x) => <div key={x.label} className="flex flex-col-reverse justify-end"><dt className="text-[13px] text-dd-dim">{x.label}</dt><dd className="font-display text-[30px] font-bold leading-tight tracking-[-0.02em]">{x.n}</dd></div>)}
            </dl>
          ) : <p className="mt-1 text-dd-dim">No ratings or readers yet. They show here once patients rate a visit or read a guide of yours.</p>}
          <p className="mt-3 border-t border-dd-line pt-2.5 text-dd-text">Patients&apos; booking requests go to {doctor.hospitalName || "your hospital"}.</p>
        </section>

        {(toReview > 0 || waiting > 0) && (
          <section className={BOX}>
            <h2 className={`${H2} mb-2.5`}>Waiting for you</h2>
            <ul>
              {toReview > 0 && <Row title={toReview === 1 ? "1 article to check" : `${toReview} articles to check`} sub="It goes live after you approve it"><Link href="/contribute?tab=pending" className={BUTTON}>Check</Link></Row>}
              {waiting > 0 && <Row title={waiting === 1 ? "1 reader comment" : `${waiting} reader comments`} sub="Held or reported under your articles"><Link href="/contribute/readers" className={BUTTON}>Open</Link></Row>}
            </ul>
          </section>
        )}

        {(gaps.length > 0 || neverWrote) && (
          <section className={BOX}>
            <h2 className={H2}>Make your page stronger</h2>
            {gaps.length > 0 && <p className="mb-2.5 mt-0.5 text-dd-dim">Send each one to us on WhatsApp and we put it on your page.</p>}
            <ul>
              {gaps.map((g) => <Row key={g.key} title={g.title} sub={g.why}><a href={ask(g.ask)} {...out} aria-label={`${g.title}, on WhatsApp`} className={BUTTON}>Send</a></Row>)}
              {neverWrote && <Row title="Answer one question" sub="Write what patients ask you most"><Link href="/contribute/write" className={BUTTON}>Write</Link></Row>}
            </ul>
          </section>
        )}

        {said.length > 0 && (
          <section className={BOX}>
            <h2 className={`${H2} mb-2.5`}>What patients say</h2>
            <ul>{said.map((r) => <li key={r.reviewId} className="border-t border-dd-line py-3"><p>{r.comment}</p><p className="text-sm text-dd-dim">{r.rating} of 5, {new Date(r.createdAt).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}</p></li>)}</ul>
          </section>
        )}

        <section className={BOX}>
          <h2 className={`${H2} mb-2.5`}>Share your page</h2>
          <ul>
            <Row title="WhatsApp card" sub="Your name and booking link"><a href={`https://wa.me/?text=${encodeURIComponent(`${doctor.name}\n${SITE_URL}${page}`)}`} {...out} className={BUTTON}>Send</a></Row>
            <Row title="Poster for your clinic" sub="Patients scan it to book"><Link href={`${page}/poster`} className={BUTTON}>Print</Link></Row>
            <Row title="Your Google listing" sub="Add the booking link there"><Link href={`${page}/share`} className={BUTTON}>Show me</Link></Row>
          </ul>
        </section>

        <div className="flex flex-wrap items-center gap-x-6"><Link href="/contribute" className={LINK}>My articles</Link><button type="button" onClick={onSignOut} className={LINK}>Sign out</button><span className="text-sm text-dd-dim">Signed in as {me.mobileMasked}</span></div>
      </div>
    </Shell>
  );
}
