"use client";

import { useEffect, useRef, useState } from "react";
import { formatMiles, formatMinutes } from "@/lib/pickup/money";

type Point = { lat: number; lng: number };

export function MapPreview({
  path,
  origin,
  destination,
  miles,
  minutes,
  loading,
}: {
  path: Point[];
  origin: string;
  destination: string;
  miles: number | null;
  minutes: number | null;
  loading: boolean;
}) {
  const node = useRef<HTMLDivElement>(null);
  const [googleKey, setGoogleKey] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    void fetch("/api/pickup/maps-key")
      .then((response) => response.json())
      .then((body: { key?: string | null }) => setGoogleKey(body.key ?? null))
      .catch(() => setGoogleKey(null))
      .finally(() => setChecked(true));
  }, []);

  useEffect(() => {
    if (!checked || !node.current || path.length < 2) return;
    const element = node.current;
    let remove = () => {};
    let cancelled = false;

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      setFailed(false);
      const draw = () => drawLeaflet(element, path).then((cleanup) => {
        if (cancelled) cleanup();
        else remove = cleanup;
      }).catch(() => {
        if (!cancelled) setFailed(true);
      });
      if (googleKey && window.google?.maps) {
        remove = drawGoogle(element, path);
      } else if (googleKey) {
        const script = document.createElement("script");
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(googleKey)}`;
        script.async = true;
        script.onload = () => {
          if (!cancelled) remove = drawGoogle(element, path);
        };
        script.onerror = () => {
          if (!cancelled) void draw();
        };
        document.head.appendChild(script);
      } else {
        void draw();
      }
    }, 50);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      remove();
      element.replaceChildren();
    };
  }, [checked, googleKey, path]);

  return (
    <div className="overflow-hidden rounded-[1.5rem] border border-border bg-surface">
      <div className="relative h-72 overflow-hidden md:h-[28rem]">
        {path.length < 2 ? (
          <div className="grid h-full place-items-center px-6 text-center text-sm text-muted">The route appears here once you choose a destination.</div>
        ) : (
          <div ref={node} className="h-full min-h-72 w-full" />
        )}
        {failed ? <p className="absolute inset-x-4 bottom-4 rounded-xl bg-background/90 px-3 py-2 text-sm">The road route is priced. The map tiles did not load, so try the page again.</p> : null}
        {loading ? (
          <div className="absolute inset-0 grid place-items-center bg-background/55">
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-label="Updating the route" />
          </div>
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-3 border-t border-border px-4 py-3 text-sm">
        <p>
          <span className="block text-muted">Distance</span>
          <span className="font-semibold">{miles == null ? "—" : formatMiles(miles)}</span>
        </p>
        <p>
          <span className="block text-muted">Travel time</span>
          <span className="font-semibold">{minutes == null ? "—" : formatMinutes(minutes)}</span>
        </p>
        <p className="col-span-2 text-muted">
          {origin || "Airport"} to {destination || "your address"}
        </p>
      </div>
    </div>
  );
}

function drawGoogle(element: HTMLDivElement, path: Point[]) {
  const maps = window.google?.maps;
  if (!maps) return () => {};
  const map = new maps.Map(element, {
    disableDefaultUI: true,
    zoomControl: true,
    clickableIcons: false,
    styles: [{ featureType: "poi", stylers: [{ visibility: "off" }] }],
  });
  const line = new maps.Polyline({ path, strokeColor: "#0b63f3", strokeWeight: 5, map });
  const start = new maps.Marker({ position: path[0], map, title: "Airport" });
  const end = new maps.Marker({ position: path[path.length - 1], map, title: "Destination" });
  const bounds = new maps.LatLngBounds();
  path.forEach((point) => bounds.extend(point));
  map.fitBounds(bounds, 48);
  return () => {
    line.setMap(null);
    start.setMap(null);
    end.setMap(null);
  };
}

async function drawLeaflet(element: HTMLDivElement, path: Point[]) {
  const leaflet = await import("leaflet");
  const map = leaflet.map(element, { zoomControl: true, attributionControl: true, scrollWheelZoom: true });
  leaflet
    .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 18,
    })
    .addTo(map);
  const latLngs = path.map((point) => leaflet.latLng(point.lat, point.lng));
  leaflet.polyline(latLngs, { color: "#0b63f3", weight: 5 }).addTo(map);
  leaflet.circleMarker(latLngs[0], { radius: 8, color: "#0b63f3", fillColor: "#d7e7ff", fillOpacity: 1 }).bindTooltip("Airport", { permanent: true, direction: "top" }).addTo(map);
  leaflet.circleMarker(latLngs[latLngs.length - 1], { radius: 8, color: "#10233a", fillColor: "#10b981", fillOpacity: 1 }).bindTooltip("Destination", { permanent: true, direction: "top" }).addTo(map);
  map.fitBounds(leaflet.latLngBounds(latLngs), { padding: [48, 48] });
  const refresh = () => map.invalidateSize();
  window.setTimeout(refresh, 50);
  window.setTimeout(refresh, 300);
  window.addEventListener("resize", refresh);
  return () => {
    window.removeEventListener("resize", refresh);
    map.remove();
  };
}

declare global {
  interface Window {
    google?: {
      maps: {
        Map: new (element: HTMLElement, options: object) => { fitBounds: (bounds: object, padding: number) => void };
        LatLngBounds: new () => { extend: (point: Point) => void };
        Polyline: new (options: object) => { setMap: (map: null) => void };
        Marker: new (options: object) => { setMap: (map: null) => void };
      };
    };
  }
}
