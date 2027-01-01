import Image from "next/image";
import { cn } from "@/lib/utils";

/** The eagle, "Doctor Dekho" and "by NexEagle". Doctor Dekho leads: it is the name patients search for. */
export default function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 md:gap-[11px]", className)}>
      {/* The file has wide empty margins round the eagle; the box crops to the bird itself. */}
      <span className="relative h-[27px] w-[38px] shrink-0 overflow-hidden md:h-[34px] md:w-[48px]" aria-hidden="true">
        <Image src="/assets/logo.webp" alt="" width={77} height={77} priority className="absolute left-1/2 top-1/2 w-[160%] max-w-none -translate-x-1/2 -translate-y-[47.700%]" />
      </span>
      <span className="flex flex-col leading-[1.15]">
        <span className="whitespace-nowrap font-display text-lg font-bold tracking-[-0.02em] text-dd-ink md:text-[22px]">Doctor <span className="text-dd-teal">Dekho</span></span>
        <span className="text-xs font-medium text-dd-dim md:text-[13px]">by NexEagle</span>
      </span>
    </span>
  );
}
