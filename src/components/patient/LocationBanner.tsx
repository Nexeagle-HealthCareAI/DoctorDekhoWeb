"use client";

import { MapPin } from "lucide-react";
import type { CityOption } from "@/data/patient";
import { cityLabel } from "@/data/patient";
import type { GeoStatus } from "@/lib/geo";
import { useTranslation } from "@/lib/i18n/I18nContext";

interface LocationBannerProps {
  status: GeoStatus;
  city: CityOption | null;
  cities: CityOption[];
  onSelect: (city: CityOption | null) => void;
}

const ALL_VALUE = "__all__";

/**
 * "Showing doctors near {city}" / "Showing all doctors" banner, backed by
 * useGeolocatedCity. Defaults to showing everyone while detecting and whenever
 * location isn't available — never narrows the list without a resolved city.
 */
export default function LocationBanner({ status, city, cities, onSelect }: LocationBannerProps) {
  const { t } = useTranslation();

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    if (e.target.value === ALL_VALUE) {
      onSelect(null);
      return;
    }
    const match = cities.find((c) => c.id === e.target.value);
    if (match) onSelect(match);
  }

  const detecting = status === "detecting" || status === "idle";

  return (
    <div className="flex items-center gap-2 px-4 sm:px-0 py-2.5 text-xs text-dd-text bg-dd-ground sm:bg-transparent border-b sm:border-0 border-dd-line">
      {detecting ? (
        <span className="w-1.5 h-1.5 rounded-full bg-dd-teal animate-pulse shrink-0" />
      ) : (
        <MapPin className="w-3.5 h-3.5 text-dd-teal shrink-0" />
      )}
      <span className="min-w-0 truncate">
        {detecting ? (
          t("location.detecting")
        ) : city ? (
          (() => {
            // Split the raw template (no vars passed, so "{city}" stays literal) around the
            // placeholder so the city name itself can be its own bold element.
            const [before, after] = t("location.showingNear").split("{city}");
            return (
              <>
                {before}
                <b className="font-bold text-dd-ink">{cityLabel(city)}</b>
                {after}
              </>
            );
          })()
        ) : (
          t("location.showingAll")
        )}
      </span>
      <select
        value={city?.id ?? ALL_VALUE}
        onChange={handleChange}
        aria-label={t("location.allLocations")}
        className="ml-auto shrink-0 bg-transparent text-xs font-bold text-dd-teal focus:outline-none cursor-pointer"
      >
        <option value={ALL_VALUE}>{t("location.allLocations")}</option>
        {cities.map((c) => (
          <option key={c.id} value={c.id}>
            {cityLabel(c)}
          </option>
        ))}
      </select>
    </div>
  );
}
