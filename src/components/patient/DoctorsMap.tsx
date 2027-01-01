"use client";

import { useEffect, useMemo, useRef } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { useTranslation } from "@/lib/i18n/I18nContext";

interface Place { id: string; name: string; latitude?: number; longitude?: number }

/** You and the doctors round you. A pin is a hospital: one doctor's name, or how many sit there; a press brings them to the top. */
export default function DoctorsMap({ doctors, point, selected, onSelect }: {
  doctors: Place[]; point: { lat: number; lon: number } | null; selected: string[]; onSelect: (ids: string[]) => void;
}) {
  const { t } = useTranslation();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const onSelectNow = useRef(onSelect);
  onSelectNow.current = onSelect;

  const places = useMemo(() => {
    const by = new Map<string, Place[]>();
    for (const d of doctors) {
      if (d.latitude == null || d.longitude == null) continue;
      const key = `${d.latitude.toFixed(4)},${d.longitude.toFixed(4)}`;
      by.set(key, [...(by.get(key) ?? []), d]);
    }
    return Array.from(by.values());
  }, [doctors]);
  const placesKey = places.map((p) => p.map((d) => d.id).join()).join("|");

  useEffect(() => {
    if (!box.current) return;
    mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";
    const m = new mapboxgl.Map({ container: box.current, style: "mapbox://styles/mapbox/streets-v12", center: point ? [point.lon, point.lat] : [87.475, 25.777], zoom: 11, cooperativeGestures: true });
    m.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "bottom-right");
    map.current = m;
    return () => { m.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const markers: mapboxgl.Marker[] = [];
    const bounds = new mapboxgl.LngLatBounds();
    if (point) {
      const you = document.createElement("div");
      you.className = "rounded-md bg-[#1f5fbf] px-[7px] py-px text-[13px] font-bold text-white ring-2 ring-white";
      you.textContent = t("map.you");
      markers.push(new mapboxgl.Marker({ element: you }).setLngLat([point.lon, point.lat]).addTo(m));
      bounds.extend([point.lon, point.lat]);
    }
    for (const here of places) {
      const at: [number, number] = [here[0].longitude!, here[0].latitude!];
      const on = here.some((d) => selected.includes(d.id));
      const pin = document.createElement("button");
      pin.type = "button";
      pin.className = `h-10 whitespace-nowrap rounded-[20px] border-2 border-dd-teal px-[11px] text-[13px] font-bold ${on ? "bg-dd-teal text-white" : "bg-white text-dd-deep"}`;
      pin.textContent = here.length === 1 ? here[0].name : t("directory.resultCountPlural", { n: here.length });
      pin.addEventListener("click", () => onSelectNow.current(here.map((d) => d.id)));
      markers.push(new mapboxgl.Marker({ element: pin }).setLngLat(at).addTo(m));
      bounds.extend(at);
    }
    if (selected.length === 0 && !bounds.isEmpty()) m.fitBounds(bounds, { padding: { top: 45, bottom: 45, left: 85, right: 85 }, maxZoom: 13, duration: 0 });
    return () => markers.forEach((x) => x.remove());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placesKey, point?.lat, point?.lon, selected.join(), t]);

  return <div ref={box} role="region" aria-label={t("map.label")} className="h-[330px] shrink-0 overflow-hidden rounded-[14px] border border-[#c9d2dd] bg-[#eef1ea]" />;
}
