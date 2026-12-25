"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatMiles, formatMinutes } from "@/lib/pickup/money";
import { googleMapsDriveUrl, type TripStop } from "@/lib/pickup/navigation";
import { customizeSettleMapStyle, SETTLE_MAP_STYLE_URL, type SettleMapStyle } from "@/lib/pickup/settle-map-style";
import type { StyleSpecification } from "maplibre-gl";

type Point = { lat: number; lng: number };
type RouteLeg = { miles: number; minutes: number; path: Point[] };
type TripRoute = {
  pickup: TripStop;
  dropoff: TripStop;
  miles: number;
  minutes: number;
  path: Point[];
  toPickup: RouteLeg | null;
  toDropoff: RouteLeg;
};

const googleMapStyle = [
  { elementType: "geometry", stylers: [{ color: "#eef3f8" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#2c4660" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#f7fbff" }] },
  { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#c5d5e6" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#cfe8d4" }, { visibility: "on" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#ffffff" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#d5e2ee" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#f4c56a" }] },
  { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#e0a93a" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#9ec9ea" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#4d7394" }] },
];

export function DriverTripNav({ jobId, pickup, dropoff }: { jobId: string; pickup: TripStop | null; dropoff: TripStop | null }) {
  const node = useRef<HTMLDivElement>(null);
  const [here, setHere] = useState<Point | null>(null);
  const [route, setRoute] = useState<TripRoute | null>(null);
  const [message, setMessage] = useState("");
  const [mapKind, setMapKind] = useState<"google" | "settle">("settle");
  const pickupStop = pickup ?? { label: "Airport pickup", lat: null, lng: null };
  const dropoffStop = dropoff ?? { label: "Drop-off", lat: null, lng: null };
  const hereKey = here ? `${here.lat.toFixed(3)},${here.lng.toFixed(3)}` : "";

  useEffect(() => {
    if (!navigator.geolocation) return;
    const watch = navigator.geolocation.watchPosition(
      (position) => setHere({ lat: position.coords.latitude, lng: position.coords.longitude }),
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 15_000 },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ id: jobId });
    if (hereKey) {
      const [lat, lng] = hereKey.split(",");
      params.set("lat", lat);
      params.set("lng", lng);
    }
    void fetch(`/api/partner/trip-route?${params}`)
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as (TripRoute & { message?: string }) | null;
        if (cancelled) return;
        if (!response.ok || !body?.path) {
          setMessage(body?.message || "The driving route could not be loaded. Open Google Maps to navigate.");
          return;
        }
        setMessage("");
        setRoute(body);
      })
      .catch(() => {
        if (!cancelled) setMessage("The driving route could not be loaded. Open Google Maps to navigate.");
      });
    return () => {
      cancelled = true;
    };
  }, [jobId, hereKey]);

  const pathKey = useMemo(() => (route?.path ?? []).map((point) => `${point.lat.toFixed(5)},${point.lng.toFixed(5)}`).join(";"), [route]);

  useEffect(() => {
    const element = node.current;
    if (!element) return;
    let cancelled = false;
    let remove = () => {};
    const points = pathKey ? pathKey.split(";").map((item) => {
      const [lat, lng] = item.split(",").map(Number);
      return { lat, lng };
    }) : [];
    const you = hereKey ? { lat: Number(hereKey.split(",")[0]), lng: Number(hereKey.split(",")[1]) } : null;
    const pickupMark = { label: pickupStop.label, lat: pickupStop.lat, lng: pickupStop.lng };
    const dropoffMark = { label: dropoffStop.label, lat: dropoffStop.lat, lng: dropoffStop.lng };

    void fetch("/api/pickup/maps-key")
      .then((response) => response.json())
      .then((body: { key?: string | null }) => body.key ?? null)
      .catch(() => null)
      .then((googleKey) => {
        if (cancelled) return;
        const drawFallback = () => drawSettleMap(element, points, you, pickupMark, dropoffMark).then((cleanup) => {
          if (cancelled) cleanup();
          else {
            remove = cleanup;
            setMapKind("settle");
          }
        });
        if (googleKey && window.google?.maps) {
          remove = drawGoogle(element, points, you, pickupMark, dropoffMark);
          setMapKind("google");
          return;
        }
        if (googleKey) {
          const script = document.createElement("script");
          script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(googleKey)}`;
          script.async = true;
          script.onload = () => {
            if (cancelled) return;
            remove = drawGoogle(element, points, you, pickupMark, dropoffMark);
            setMapKind("google");
          };
          script.onerror = () => {
            if (!cancelled) void drawFallback();
          };
          document.head.appendChild(script);
          return;
        }
        void drawFallback();
      });

    return () => {
      cancelled = true;
      remove();
      element.replaceChildren();
    };
  }, [pathKey, hereKey, pickupStop.label, pickupStop.lat, pickupStop.lng, dropoffStop.label, dropoffStop.lat, dropoffStop.lng]);

  const pickupUrl = googleMapsDriveUrl({ destination: pickupStop, origin: here });
  const dropoffUrl = googleMapsDriveUrl({ destination: dropoffStop, origin: here });
  const fullUrl = googleMapsDriveUrl({ destination: dropoffStop, waypoint: pickupStop, origin: here });

  return (
    <section className="settle-drive overflow-hidden rounded-[1.5rem] border border-[#d5e4f2] bg-white shadow-[0_18px_40px_-28px_rgba(16,35,58,0.45)]">
      <div className="flex flex-wrap items-end justify-between gap-3 bg-[#10233a] px-4 py-4 text-white">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9ec2ff]">SettlingIN Drive</p>
          <h4 className="mt-1 text-lg font-semibold">Live trip map</h4>
          <p className="mt-1 max-w-xl text-sm leading-6 text-[#c5d5e6]">Pickup at {pickupStop.label}. Drop-off at {dropoffStop.address || dropoffStop.label}.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#fbbf24]">Driver</span>
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#9ec2ff]">Pickup</span>
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#6ee7b7]">Drop-off</span>
          <p className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#d7e7ff]">{mapKind === "google" ? "Google Maps" : "Live route"}</p>
        </div>
      </div>
      <div className="relative">
        <div ref={node} className="settle-drive-map h-72 w-full md:h-[26rem]" />
      </div>
      <div className="grid gap-3 px-4 py-4">
        {route ? (
          <div className="grid grid-cols-2 gap-3 text-sm">
            <p className="rounded-2xl bg-[#f3f7fb] px-3 py-3">
              <span className="block text-muted">Trip distance</span>
              <span className="font-semibold">{formatMiles(route.miles)}</span>
            </p>
            <p className="rounded-2xl bg-[#f3f7fb] px-3 py-3">
              <span className="block text-muted">Trip time</span>
              <span className="font-semibold">{formatMinutes(route.minutes)}</span>
            </p>
          </div>
        ) : null}
        {message ? <p className="text-sm text-muted">{message}</p> : null}
        <div className="flex flex-wrap gap-2">
          <a href={pickupUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Navigate to pickup</a>
          <a href={dropoffUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm font-semibold">Navigate to drop-off</a>
          <a href={fullUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm font-semibold">Open full trip in Google Maps</a>
        </div>
      </div>
    </section>
  );
}

function drawGoogle(element: HTMLDivElement, path: Point[], you: Point | null, pickup: TripStop, dropoff: TripStop) {
  const maps = window.google?.maps as GoogleMapsApi | undefined;
  if (!maps) return () => {};
  const focus = you ?? path[0] ?? { lat: pickup.lat ?? 51.5074, lng: pickup.lng ?? -0.1278 };
  const map = new maps.Map(element, {
    disableDefaultUI: true,
    zoomControl: true,
    clickableIcons: false,
    center: focus,
    zoom: 11,
    styles: googleMapStyle,
    backgroundColor: "#eef3f8",
  });
  const bounds = new maps.LatLngBounds();
  if (path.length >= 2) {
    new maps.Polyline({ path, strokeColor: "#ffffff", strokeWeight: 10, strokeOpacity: 0.95, map });
    new maps.Polyline({ path, strokeColor: "#0b63f3", strokeWeight: 6, strokeOpacity: 1, map });
    path.forEach((point) => bounds.extend(point));
  }
  if (you) {
    new maps.Marker({ position: you, map, title: "Driver", icon: googlePin(maps, "#f59e0b", "D") });
    bounds.extend(you);
  }
  if (pickup.lat != null && pickup.lng != null) {
    const point = { lat: pickup.lat, lng: pickup.lng };
    new maps.Marker({ position: point, map, title: pickup.label, icon: googlePin(maps, "#0b63f3", "P") });
    bounds.extend(point);
  }
  if (dropoff.lat != null && dropoff.lng != null) {
    const point = { lat: dropoff.lat, lng: dropoff.lng };
    new maps.Marker({ position: point, map, title: dropoff.label, icon: googlePin(maps, "#10b981", "A") });
    bounds.extend(point);
  }
  map.fitBounds(bounds, 48);
  return () => {};
}

async function drawSettleMap(element: HTMLDivElement, path: Point[], you: Point | null, pickup: TripStop, dropoff: TripStop) {
  try {
    return await drawVectorMap(element, path, you, pickup, dropoff);
  } catch {
    element.replaceChildren();
    return drawLeaflet(element, path, you, pickup, dropoff);
  }
}

async function drawVectorMap(element: HTMLDivElement, path: Point[], you: Point | null, pickup: TripStop, dropoff: TripStop) {
  const maplibregl = await import("maplibre-gl");
  maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
  const style = customizeSettleMapStyle(await fetch(SETTLE_MAP_STYLE_URL).then((response) => {
    if (!response.ok) throw new Error("Map style unavailable");
    return response.json() as Promise<SettleMapStyle>;
  }));
  const focus = you ?? path[0] ?? { lat: pickup.lat ?? 51.5074, lng: pickup.lng ?? -0.1278 };
  const map = new maplibregl.Map({
    container: element,
    style: style as StyleSpecification,
    center: [focus.lng, focus.lat],
    zoom: 11,
    attributionControl: { compact: true },
  });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
  map.resize();

  const marks: [number, number][] = [];
  const addMark = (point: Point, kind: "driver" | "pickup" | "dropoff", label: string) => {
    const pin = document.createElement("div");
    pin.className = `settle-pin settle-pin-${kind}`;
    pin.innerHTML = `<span class="settle-pin-label">${label}</span><span class="settle-pin-mark"><span>${kind === "driver" ? "D" : kind === "pickup" ? "P" : "A"}</span></span>`;
    new maplibregl.Marker({ element: pin, anchor: "bottom" }).setLngLat([point.lng, point.lat]).addTo(map);
    marks.push([point.lng, point.lat]);
  };

  try {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error("Map failed to load")), 12_000);
      map.once("load", () => {
        window.clearTimeout(timer);
        resolve();
      });
    });
  } catch (error) {
    map.remove();
    throw error;
  }

  if (path.length >= 2) {
    const coordinates = path.map((point) => [point.lng, point.lat]);
    map.addSource("trip-route", {
      type: "geojson",
      data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates } },
    });
    map.addLayer({
      id: "trip-route-casing",
      type: "line",
      source: "trip-route",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#ffffff", "line-width": 10 },
    });
    map.addLayer({
      id: "trip-route-line",
      type: "line",
      source: "trip-route",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#0b63f3", "line-width": 6 },
    });
    coordinates.forEach((pair) => marks.push(pair as [number, number]));
  }
  if (you) addMark(you, "driver", "Driver");
  if (pickup.lat != null && pickup.lng != null) addMark({ lat: pickup.lat, lng: pickup.lng }, "pickup", "Pickup");
  if (dropoff.lat != null && dropoff.lng != null) addMark({ lat: dropoff.lat, lng: dropoff.lng }, "dropoff", "Drop-off");
  if (marks.length > 1) {
    const bounds = marks.reduce(
      (box, pair) => box.extend(pair),
      new maplibregl.LngLatBounds(marks[0], marks[0]),
    );
    map.fitBounds(bounds, { padding: { top: 72, right: 56, bottom: 48, left: 56 }, maxZoom: 13 });
  }
  const refresh = () => map.resize();
  const observer = new ResizeObserver(refresh);
  observer.observe(element);
  window.requestAnimationFrame(refresh);
  window.setTimeout(refresh, 50);
  window.setTimeout(refresh, 300);
  window.addEventListener("resize", refresh);
  return () => {
    observer.disconnect();
    window.removeEventListener("resize", refresh);
    map.remove();
  };
}

async function drawLeaflet(element: HTMLDivElement, path: Point[], you: Point | null, pickup: TripStop, dropoff: TripStop) {
  const leaflet = await import("leaflet");
  const focus = you ?? path[0] ?? { lat: pickup.lat ?? 51.5074, lng: pickup.lng ?? -0.1278 };
  const map = leaflet.map(element, { zoomControl: false, attributionControl: true, scrollWheelZoom: true }).setView([focus.lat, focus.lng], 11);
  leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap",
    maxZoom: 18,
  }).addTo(map);
  leaflet.control.zoom({ position: "topright" }).addTo(map);
  const marks: [number, number][] = [];
  if (path.length >= 2) {
    const latLngs = path.map((point) => leaflet.latLng(point.lat, point.lng));
    leaflet.polyline(latLngs, { color: "#ffffff", weight: 10, opacity: 0.95, lineCap: "round", lineJoin: "round" }).addTo(map);
    leaflet.polyline(latLngs, { color: "#0b63f3", weight: 6, opacity: 1, lineCap: "round", lineJoin: "round" }).addTo(map);
    latLngs.forEach((point) => marks.push([point.lat, point.lng]));
  }
  if (you) {
    leaflet.marker([you.lat, you.lng], { icon: settleIcon(leaflet, "driver", "Driver"), zIndexOffset: 400 }).addTo(map);
    marks.push([you.lat, you.lng]);
  }
  if (pickup.lat != null && pickup.lng != null) {
    leaflet.marker([pickup.lat, pickup.lng], { icon: settleIcon(leaflet, "pickup", "Pickup"), zIndexOffset: 300 }).addTo(map);
    marks.push([pickup.lat, pickup.lng]);
  }
  if (dropoff.lat != null && dropoff.lng != null) {
    leaflet.marker([dropoff.lat, dropoff.lng], { icon: settleIcon(leaflet, "dropoff", "Drop-off"), zIndexOffset: 300 }).addTo(map);
    marks.push([dropoff.lat, dropoff.lng]);
  }
  if (marks.length > 1) map.fitBounds(leaflet.latLngBounds(marks), { padding: [36, 36] });
  const refresh = () => map.invalidateSize();
  window.setTimeout(refresh, 50);
  window.setTimeout(refresh, 300);
  window.addEventListener("resize", refresh);
  return () => {
    window.removeEventListener("resize", refresh);
    map.remove();
  };
}

function settleIcon(leaflet: typeof import("leaflet"), kind: "driver" | "pickup" | "dropoff", label: string) {
  return leaflet.divIcon({
    className: "settle-pin-wrap",
    html: `<div class="settle-pin settle-pin-${kind}"><span class="settle-pin-label">${label}</span><span class="settle-pin-mark"><span>${kind === "driver" ? "D" : kind === "pickup" ? "P" : "A"}</span></span></div>`,
    iconSize: [72, 52],
    iconAnchor: [36, 52],
  });
}

function googlePin(maps: GoogleMapsApi, color: string, letter: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="46" viewBox="0 0 36 46"><path d="M18 1c8.3 0 15 6.6 15 14.8 0 10.4-15 28.2-15 28.2S3 26.2 3 15.8C3 7.6 9.7 1 18 1z" fill="${color}" stroke="#fff" stroke-width="2"/><circle cx="18" cy="16" r="7.2" fill="#fff"/><text x="18" y="19.5" text-anchor="middle" font-size="10" font-family="Arial" font-weight="700" fill="${color}">${letter}</text></svg>`;
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: maps.Size ? new maps.Size(36, 46) : { width: 36, height: 46 },
    anchor: maps.Point ? new maps.Point(18, 46) : { x: 18, y: 46 },
  };
}

type GoogleMapsApi = {
  Map: new (element: HTMLElement, options: object) => {
    fitBounds: (bounds: object, padding: number) => void;
  };
  LatLngBounds: new () => { extend: (point: Point) => void };
  Polyline: new (options: object) => void;
  Marker: new (options: object) => void;
  Size?: new (width: number, height: number) => object;
  Point?: new (x: number, y: number) => object;
};
