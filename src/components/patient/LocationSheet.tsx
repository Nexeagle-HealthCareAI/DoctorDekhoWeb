"use client";

import { useState } from "react";
import { MapPin } from "lucide-react";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { detectAgain, setLocation, useSharedLocation } from "@/lib/location/store";
import { TOWNS } from "@/lib/location/towns";
import { cn } from "@/lib/utils";
import Sheet from "./Sheet";

/** "Where are you?": the phone's position, or one of the towns. */
export function LocationSheet({ onClose, onChange }: { onClose: () => void; onChange?: () => void }) {
  const { t } = useTranslation();
  const { city, source, coords } = useSharedLocation();
  const [state, setState] = useState<"" | "busy" | "failed">("");
  const usingPhone = source === "detected" && !!coords;

  async function takePhonePosition() {
    setState("busy");
    const found = await detectAgain();
    if (!found) return setState("failed");
    onChange?.();
    onClose();
  }

  return (
    <Sheet title={t("where.title")} sub={t("where.sub")} onClose={onClose}>
      <button type="button" onClick={() => void takePhonePosition()} disabled={state === "busy"} className="h-[54px] shrink-0 rounded-xl bg-dd-teal text-base font-bold text-white">
        {state === "busy" ? t("topbar.detecting") : t("where.usePhone")}
      </button>
      {state === "failed" && <p role="alert" className="text-sm text-[#a3301a]">{t("where.failed")}</p>}
      <p className="text-sm font-semibold">{t("where.orTown")}</p>
      <div className="grid grid-cols-2 gap-2">
        {TOWNS.map((town) => {
          const on = !usingPhone && city?.id === town.id;
          return (
            <button
              key={town.id}
              type="button"
              aria-pressed={on}
              onClick={() => { setLocation({ city: { id: town.id, name: town.name, state: town.state } }, "picked"); onChange?.(); onClose(); }}
              className={cn("h-12 rounded-[10px] border-[1.5px] font-semibold", on ? "border-dd-teal bg-dd-teal text-white" : "border-dd-line bg-white text-dd-ink")}
            >
              {town.name}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

/** The patient's place in the top bar, or as an underlined word in a sentence. */
export default function LocationButton({ inline = false, onChange }: { inline?: boolean; onChange?: () => void }) {
  const { t } = useTranslation();
  const { city } = useSharedLocation();
  const [open, setOpen] = useState(false);
  const place = city?.name ?? t("where.choose");
  return (
    <>
      {inline ? (
        <button type="button" onClick={() => setOpen(true)} className="-my-1.5 py-1.5 font-semibold text-dd-teal underline underline-offset-[3px]">{place}</button>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="flex h-11 items-center gap-[5px] px-2 text-sm font-semibold text-dd-ink md:text-[15px]">
          <MapPin className="h-4 w-4 text-dd-teal" aria-hidden="true" />
          <span className="max-w-[7.5rem] truncate">{place}</span>
        </button>
      )}
      {open && <LocationSheet onClose={() => setOpen(false)} onChange={onChange} />}
    </>
  );
}
