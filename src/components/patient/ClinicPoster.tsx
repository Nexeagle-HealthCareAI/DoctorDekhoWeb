"use client";

import Link from "next/link";
import QRCode from "react-qr-code";
import BrandMark from "./BrandMark";
import DoctorPhoto from "./DoctorPhoto";

const PRINT = `@media print { @page { size: A4; margin: 0 } html, body { margin: 0; background: #fff } body > *:not(:has(#poster)) { display: none !important } #poster { -webkit-print-color-adjust: exact; print-color-adjust: exact; zoom: 1 !important; box-shadow: none !important; margin: 0 !important } }`;

interface Props { name: string; photo?: string; initials: string; kind: string; qualifications: string; hospital: string; link: string; back: string }

/** One A4 sheet. On a screen it is shown smaller, with a Print button; printed, only the sheet comes out. */
export default function ClinicPoster({ name, photo, initials, kind, qualifications, hospital, link, back }: Props) {
  const nameSize = name.length > 22 ? "text-[46px]" : "text-[62px]";
  return (
    <div className="min-h-screen bg-dd-ground print:bg-white">
      <style dangerouslySetInnerHTML={{ __html: PRINT }} />
      <div className="mx-auto flex max-w-[794px] flex-wrap items-center justify-between gap-3 px-4 py-4 print:hidden">
        <Link href={back} className="flex min-h-[44px] items-center font-semibold text-dd-teal underline underline-offset-[3px]">Back</Link>
        <button type="button" onClick={() => window.print()} className="h-[52px] rounded-xl bg-dd-teal px-6 font-bold text-white">Print the poster</button>
      </div>
      <div id="poster" className="mx-auto flex h-[1122px] w-[794px] flex-col overflow-hidden bg-white text-base text-dd-ink shadow-sm [zoom:0.45] min-[480px]:[zoom:0.55] md:[zoom:0.9] lg:[zoom:1]">
        <div className="flex h-[426px] shrink-0 items-end justify-between gap-5 bg-dd-tint px-14 pt-14">
          <div className="min-w-0 pb-12">
            <div className={`font-display font-bold leading-[1.05] tracking-[-0.02em] text-dd-ink ${nameSize}`}>{name}</div>
            <p className="mt-4 text-[27px] font-semibold text-dd-teal">{kind}</p>
            {qualifications && <p className="mt-0.5 text-[21px] leading-snug">{qualifications}</p>}
          </div>
          <DoctorPhoto photo={photo} name={name} initials={initials} gradient="" size={400} imageClassName="h-[340px] w-[280px] shrink-0 rounded-t-[20px] object-cover object-top"
            fallbackClassName="mb-12 flex h-[200px] w-[200px] shrink-0 items-center justify-center rounded-[20px] bg-white font-display text-7xl font-bold text-dd-teal" />
        </div>
        <div className="flex flex-1 items-center gap-12 px-14">
          <QRCode value={link} size={240} fgColor="#0e2144" className="shrink-0" aria-label={`QR code for the page of ${name}`} />
          <div>
            <h1 lang="hi" className="font-sans text-[46px] font-bold leading-[1.3] tracking-normal">नंबर घर से लगाइए</h1>
            <p lang="hi" className="mt-3.5 text-[25px] leading-normal">फ़ोन के कैमरे से स्कैन करें और समय चुनें। अस्पताल समय पक्का करेगा।</p>
            <p className="mt-3.5 text-xl text-dd-text">Scan with your phone camera and pick a time. The hospital confirms it.</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center justify-between gap-6 border-t border-dd-line px-14 py-[26px] text-xl">
          <span className="font-semibold">{hospital}</span>
          <BrandMark className="shrink-0" />
        </div>
      </div>
      <div className="h-10 print:hidden" />
    </div>
  );
}
