"use client";

import { useEffect, useRef } from "react";

type Point = { latitude: number; longitude: number };

export function TripMap({ points }: { points: Point[] }) {
  const node = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = node.current;
    if (!element) return;
    let cancelled = false;
    let cleanup = () => {};
    void import("leaflet").then((leaflet) => {
      if (cancelled || !element) return;
      const focus = points.at(-1) ?? { latitude: 51.5074, longitude: -0.1278 };
      const map = leaflet.map(element, { zoomControl: true, attributionControl: true, scrollWheelZoom: false }).setView([focus.latitude, focus.longitude], points.length ? 12 : 6);
      leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap", maxZoom: 18 }).addTo(map);
      if (points.length) {
        const latLngs = points.map((point) => leaflet.latLng(point.latitude, point.longitude));
        if (latLngs.length > 1) leaflet.polyline(latLngs, { color: "#0b63f3", weight: 4 }).addTo(map);
        leaflet.circleMarker(latLngs[latLngs.length - 1], { radius: 8, color: "#92400e", fillColor: "#f59e0b", fillOpacity: 1 }).bindTooltip("Driver", { permanent: true, direction: "top" }).addTo(map);
        if (latLngs.length > 1) map.fitBounds(leaflet.latLngBounds(latLngs), { padding: [24, 24] });
      }
      window.setTimeout(() => map.invalidateSize(), 50);
      cleanup = () => map.remove();
    });
    return () => {
      cancelled = true;
      cleanup();
      element.replaceChildren();
    };
  }, [points]);

  return <div ref={node} className="h-56 w-full overflow-hidden rounded-2xl border border-border" />;
}
