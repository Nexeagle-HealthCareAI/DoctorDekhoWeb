"use client";

import { useNavigation } from "@/components/navigation/NavigationProvider";
import { useTranslation } from "@/lib/i18n/I18nContext";

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

interface DoctorLocationMapProps {
  latitude: number;
  longitude: number;
  /** Shown in the navigation overlay's title and used to label the image for screen readers. */
  label: string;
  /** Full address, used by the navigation overlay's header. */
  address?: string;
  /** The patient, shown as a blue pin beside the hospital's. */
  from?: { lat: number; lon: number } | null;
}

// A static Mapbox preview image, not the full mapbox-gl JS map -- this renders on every doctor
// detail page (a public, SEO-crawled, high-traffic route), and a single fixed pin has no need
// for pan/zoom/interactivity, so shipping ~200KB of map JS here would be pure waste. Tapping the
// image opens the in-page navigation overlay (see NavigationProvider), which is where the
// interactive map + route + turn-by-turn steps actually load -- only for visitors who ask for them.
export default function DoctorLocationMap({ latitude, longitude, label, address, from }: DoctorLocationMapProps) {
  const { openNavigation } = useNavigation();
  const { t } = useTranslation();
  if (!MAPBOX_TOKEN) return null;

  // Two decimals (about a kilometre) are enough to show which way the hospital lies, and keep the patient's exact
  // position out of the picture's address.
  const you = from ? `pin-s+1f5fbf(${from.lon.toFixed(2)},${from.lat.toFixed(2)}),` : "";
  const view = from ? "auto" : `${longitude},${latitude},15,0`;
  const src = `https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/${you}pin-l+15796f(${longitude},${latitude})/${view}/640x240@2x?${from ? "padding=50&" : ""}access_token=${MAPBOX_TOKEN}`;

  return (
    <button type="button" onClick={() => openNavigation({ name: label, latitude, longitude, address })} aria-label={`${t("booking.directions")}: ${label}`}
      className="block h-[200px] w-full overflow-hidden rounded-[14px] border border-[#c9d2dd] bg-[#eef1ea]">
      {/* eslint-disable-next-line @next/next/no-img-element -- external, dynamically-generated Mapbox image; next/image would need a remote-pattern allowlist for no real benefit here */}
      <img src={src} alt={`Map showing the location of ${label}`} className="h-full w-full object-cover" loading="lazy" />
    </button>
  );
}
