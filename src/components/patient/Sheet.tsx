"use client";

import type { ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useTranslation } from "@/lib/i18n/I18nContext";

/** A sheet from the bottom of a phone; a window in the middle of a larger screen. */
export default function Sheet({ title, sub, onClose, children }: { title: ReactNode; sub?: ReactNode; onClose: () => void; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <DialogPrimitive.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[100] bg-dd-ink/55" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-[100] flex max-h-[94dvh] flex-col gap-3.5 overflow-y-auto overscroll-contain rounded-t-[20px] bg-white px-4 pb-[calc(18px+env(safe-area-inset-bottom))] pt-4 text-[15px] leading-[1.4] text-dd-ink focus:outline-none md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:w-[460px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[20px] md:p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <DialogPrimitive.Title className="font-display text-xl font-semibold leading-tight tracking-normal text-dd-ink">{title}</DialogPrimitive.Title>
              {sub && <p className="mt-0.5 text-sm text-dd-dim">{sub}</p>}
            </div>
            <DialogPrimitive.Close aria-label={t("booking.close")} className="-mr-2 -mt-1.5 flex h-11 w-11 shrink-0 items-center justify-center text-dd-ink">
              <X className="h-[22px] w-[22px]" aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
