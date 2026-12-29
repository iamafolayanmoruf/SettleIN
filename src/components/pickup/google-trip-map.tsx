"use client";

import { useEffect, useRef, useState } from "react";
import { googleMapStyle, googlePin, loadGoogleMaps, type GoogleMapHandle, type MapPoint } from "@/lib/pickup/google-maps";

export type TripMarker = {
  point: MapPoint;
  kind: "driver" | "user" | "pickup" | "dropoff";
  label: string;
};

const letters = {
  driver: "D",
  user: "U",
  pickup: "P",
  dropoff: "A",
};

const colors = {
  driver: "#f59e0b",
  user: "#0b63f3",
  pickup: "#0b63f3",
  dropoff: "#10b981",
};

let keyPromise: Promise<string | null> | null = null;

function mapsKey() {
  if (!keyPromise) {
    keyPromise = fetch("/api/pickup/maps-key")
      .then((response) => response.json())
      .then((body: { key?: string | null }) => body.key ?? null)
      .catch(() => null);
  }
  return keyPromise;
}

function spread(markers: TripMarker[]) {
  return markers.map((marker, index) => {
    const overlap = markers.slice(0, index).some((other) => Math.abs(other.point.lat - marker.point.lat) < 0.0008 && Math.abs(other.point.lng - marker.point.lng) < 0.0008);
    if (!overlap) return marker;
    return { ...marker, point: { lat: marker.point.lat + 0.0012, lng: marker.point.lng + 0.0012 } };
  });
}

type LeafletMap = {
  remove: () => void;
  invalidateSize: () => void;
  fitBounds: (bounds: object, options: object) => void;
  setView: (point: [number, number], zoom: number) => void;
};

type Drawn = {
  kind: "google" | "settle";
  update: (path: MapPoint[], markers: TripMarker[]) => void;
  remove: () => void;
};

export function GoogleTripMap({
  path,
  markers,
  className,
}: {
  path: MapPoint[];
  markers: TripMarker[];
  className?: string;
}) {
  const node = useRef<HTMLDivElement>(null);
  const drawn = useRef<Drawn | null>(null);
  const latest = useRef({ path, markers });
  const [mapKind, setMapKind] = useState<"google" | "settle" | "">("");
  const [failed, setFailed] = useState(false);
  latest.current = { path, markers };
  const pathKey = path.map((point) => `${point.lat.toFixed(5)},${point.lng.toFixed(5)}`).join(";");
  const markerKey = markers.map((marker) => `${marker.kind}:${marker.point.lat.toFixed(5)},${marker.point.lng.toFixed(5)}`).join("|");

  useEffect(() => {
    const element = node.current;
    if (!element) return;
    let cancelled = false;

    void mapsKey().then(async (key) => {
      if (cancelled || !element) return;
      try {
        let next: Drawn;
        if (key) {
          await loadGoogleMaps(key);
          if (cancelled) return;
          next = drawGoogle(element);
          setMapKind("google");
        } else {
          next = await drawFallback(element);
          if (cancelled) {
            next.remove();
            return;
          }
          setMapKind("settle");
        }
        drawn.current = next;
        next.update(latest.current.path, spread(latest.current.markers));
        setFailed(false);
      } catch {
        if (!cancelled) setFailed(true);
      }
    });

    return () => {
      cancelled = true;
      drawn.current?.remove();
      drawn.current = null;
      element.replaceChildren();
    };
  }, []);

  useEffect(() => {
    drawn.current?.update(path, spread(markers));
  }, [pathKey, markerKey, path, markers]);

  return (
    <div className={`relative ${className ?? ""}`}>
      <div ref={node} className="settle-drive-map h-full min-h-72 w-full" />
      {mapKind ? (
        <p className="pointer-events-none absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-[#10233a] shadow-sm">
          {mapKind === "google" ? "Google Maps" : "Live route"}
        </p>
      ) : failed ? null : (
        <div className="absolute inset-0 grid place-items-center bg-[#eef3f8] text-sm font-semibold text-[#2c4660]">Loading the map…</div>
      )}
      {failed ? <p className="absolute inset-x-4 bottom-4 rounded-xl bg-white/95 px-3 py-2 text-sm">The map could not be loaded. Try the page again.</p> : null}
    </div>
  );
}

function drawGoogle(element: HTMLDivElement): Drawn {
  const maps = window.google?.maps;
  if (!maps) throw new Error("Google Maps unavailable");
  const map: GoogleMapHandle = new maps.Map(element, {
    disableDefaultUI: true,
    zoomControl: true,
    mapTypeControl: false,
    streetViewControl: false,
    fullscreenControl: true,
    clickableIcons: false,
    center: { lat: 51.5074, lng: -0.1278 },
    zoom: 11,
    styles: googleMapStyle,
    backgroundColor: "#eef3f8",
  });
  let lines: { setMap: (map: null) => void }[] = [];
  let pins: { setMap: (map: null) => void }[] = [];
  const traffic = maps.TrafficLayer ? new maps.TrafficLayer() : null;
  traffic?.setMap(map);
  return {
    kind: "google",
    update(path, markers) {
      lines.forEach((line) => line.setMap(null));
      pins.forEach((pin) => pin.setMap(null));
      lines = [];
      pins = [];
      const bounds = new maps.LatLngBounds();
      if (path.length >= 2) {
        lines.push(new maps.Polyline({ path, strokeColor: "#ffffff", strokeWeight: 10, strokeOpacity: 0.95, map }));
        lines.push(new maps.Polyline({ path, strokeColor: "#0b63f3", strokeWeight: 6, strokeOpacity: 1, map }));
        path.forEach((point) => bounds.extend(point));
      }
      markers.forEach((marker) => {
        pins.push(new maps.Marker({
          position: marker.point,
          map,
          title: marker.label,
          icon: googlePin(colors[marker.kind], letters[marker.kind]),
        }));
        bounds.extend(marker.point);
      });
      if (path.length >= 2 || markers.length > 1) map.fitBounds(bounds, 56);
      else if (markers[0]) {
        map.setCenter(markers[0].point);
        map.setZoom(13);
      }
    },
    remove() {
      traffic?.setMap(null);
      lines.forEach((line) => line.setMap(null));
      pins.forEach((pin) => pin.setMap(null));
    },
  };
}

async function drawFallback(element: HTMLDivElement): Promise<Drawn> {
  const leaflet = await import("leaflet");
  const map = leaflet.map(element, { zoomControl: true, attributionControl: true, scrollWheelZoom: true }).setView([51.5074, -0.1278], 11) as unknown as LeafletMap;
  leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap", maxZoom: 18 }).addTo(map as never);
  const layer = leaflet.layerGroup().addTo(map as never);
  const refresh = () => map.invalidateSize();
  window.setTimeout(refresh, 50);
  window.setTimeout(refresh, 300);
  window.addEventListener("resize", refresh);
  return {
    kind: "settle",
    update(path, markers) {
      layer.clearLayers();
      const bounds: [number, number][] = [];
      if (path.length >= 2) {
        const latLngs = path.map((point) => leaflet.latLng(point.lat, point.lng));
        leaflet.polyline(latLngs, { color: "#ffffff", weight: 10, opacity: 0.95 }).addTo(layer);
        leaflet.polyline(latLngs, { color: "#0b63f3", weight: 6 }).addTo(layer);
        latLngs.forEach((point) => bounds.push([point.lat, point.lng]));
      }
      markers.forEach((marker) => {
        leaflet.marker([marker.point.lat, marker.point.lng], {
          icon: leaflet.divIcon({
            className: "settle-pin-wrap",
            html: `<div class="settle-pin settle-pin-${marker.kind}"><span class="settle-pin-label">${marker.label}</span><span class="settle-pin-mark"><span>${letters[marker.kind]}</span></span></div>`,
            iconSize: [72, 52],
            iconAnchor: [36, 52],
          }),
        }).addTo(layer);
        bounds.push([marker.point.lat, marker.point.lng]);
      });
      if (bounds.length > 1) map.fitBounds(leaflet.latLngBounds(bounds), { padding: [48, 48] });
      else if (bounds[0]) map.setView(bounds[0], 13);
      refresh();
    },
    remove() {
      window.removeEventListener("resize", refresh);
      map.remove();
    },
  };
}
