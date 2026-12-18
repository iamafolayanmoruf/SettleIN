"use client";

import { useEffect, useRef, useState } from "react";
import { formatMiles, formatMinutes } from "@/lib/pickup/money";

type Point = { lat: number; lng: number };

const fallback: Point = { lat: 51.5074, lng: -0.1278 };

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
  const [you, setYou] = useState<Point | null>(null);
  const [locating, setLocating] = useState(true);
  const [denied, setDenied] = useState(false);
  const route = path.length >= 2;

  useEffect(() => {
    void fetch("/api/pickup/maps-key")
      .then((response) => response.json())
      .then((body: { key?: string | null }) => setGoogleKey(body.key ?? null))
      .catch(() => setGoogleKey(null))
      .finally(() => setChecked(true));
  }, []);

  useEffect(() => {
    if (!navigator.geolocation) {
      setLocating(false);
      setDenied(true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setYou({ lat: position.coords.latitude, lng: position.coords.longitude });
        setLocating(false);
      },
      () => {
        setDenied(true);
        setLocating(false);
      },
      { enableHighAccuracy: true, maximumAge: 60_000, timeout: 12_000 },
    );
  }, []);

  const pathKey = path.map((point) => `${point.lat.toFixed(5)},${point.lng.toFixed(5)}`).join(";");
  const youKey = you ? `${you.lat.toFixed(5)},${you.lng.toFixed(5)}` : "";

  useEffect(() => {
    if (!checked || !node.current) return;
    const element = node.current;
    let remove = () => {};
    let cancelled = false;
    const points = pathKey ? pathKey.split(";").map((item) => {
      const [lat, lng] = item.split(",").map(Number);
      return { lat, lng };
    }) : [];
    const here = youKey ? { lat: Number(youKey.split(",")[0]), lng: Number(youKey.split(",")[1]) } : null;

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      setFailed(false);
      const draw = () => drawLeaflet(element, points, here).then((cleanup) => {
        if (cancelled) cleanup();
        else remove = cleanup;
      }).catch(() => {
        if (!cancelled) setFailed(true);
      });
      if (googleKey && window.google?.maps) {
        remove = drawGoogle(element, points, here);
      } else if (googleKey) {
        const script = document.createElement("script");
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(googleKey)}`;
        script.async = true;
        script.onload = () => {
          if (!cancelled) remove = drawGoogle(element, points, here);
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
  }, [checked, googleKey, pathKey, youKey]);

  return (
    <div className="overflow-hidden rounded-[1.5rem] border border-border bg-surface">
      <div className="relative h-72 overflow-hidden md:h-[28rem]">
        <div ref={node} className="h-full min-h-72 w-full" />
        {!route && !you && !locating ? (
          <div className="pointer-events-none absolute inset-x-4 bottom-4 rounded-xl bg-background/90 px-3 py-2 text-center text-sm text-muted">
            {denied ? "Allow location to see where you are. The driver route appears once you choose a destination." : "Choose a destination to see the driver route."}
          </div>
        ) : null}
        {failed ? <p className="absolute inset-x-4 bottom-4 rounded-xl bg-background/90 px-3 py-2 text-sm">The road route is priced. The map tiles did not load, so try the page again.</p> : null}
        {loading || locating ? (
          <div className="absolute inset-0 grid place-items-center bg-background/55">
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-label={locating ? "Finding your location" : "Updating the route"} />
          </div>
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-3 border-t border-border px-4 py-3 text-sm">
        <p>
          <span className="block text-muted">Driver distance</span>
          <span className="font-semibold">{miles == null ? "—" : formatMiles(miles)}</span>
        </p>
        <p>
          <span className="block text-muted">Driver time</span>
          <span className="font-semibold">{minutes == null ? "—" : formatMinutes(minutes)}</span>
        </p>
        <p className="col-span-2 text-muted">
          {route ? `${origin || "Pickup"} to ${destination || "drop-off"}` : you ? "You are here. Choose where the driver should drop you." : "Pickup to drop-off"}
        </p>
      </div>
    </div>
  );
}

function drawGoogle(element: HTMLDivElement, path: Point[], you: Point | null) {
  const maps = window.google?.maps;
  if (!maps) return () => {};
  const focus = path[0] ?? you ?? fallback;
  const map = new maps.Map(element, {
    disableDefaultUI: true,
    zoomControl: true,
    clickableIcons: false,
    center: focus,
    zoom: path.length >= 2 ? 10 : 13,
    styles: [{ featureType: "poi", stylers: [{ visibility: "off" }] }],
  });
  const bounds = new maps.LatLngBounds();
  if (you) new maps.Marker({ position: you, map, title: "You" });
  let stop = () => {};
  if (path.length >= 2) {
    new maps.Polyline({ path, strokeColor: "#0b63f3", strokeWeight: 5, map });
    new maps.Marker({ position: path[0], map, title: "Pickup" });
    new maps.Marker({ position: path[path.length - 1], map, title: "Drop-off" });
    path.forEach((point) => bounds.extend(point));
    map.fitBounds(bounds, 48);
    const driver = new maps.Marker({ position: path[0], map, title: "Driver" });
    stop = animate(path, (point) => driver.setPosition(point));
  } else if (you) {
    map.setCenter(you);
    map.setZoom(14);
  }
  return stop;
}

async function drawLeaflet(element: HTMLDivElement, path: Point[], you: Point | null) {
  const leaflet = await import("leaflet");
  const focus = path[0] ?? you ?? fallback;
  const map = leaflet.map(element, { zoomControl: true, attributionControl: true, scrollWheelZoom: true }).setView([focus.lat, focus.lng], path.length >= 2 ? 10 : 13);
  leaflet
    .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 18,
    })
    .addTo(map);
  let stop = () => {};
  if (you) {
    leaflet.circleMarker([you.lat, you.lng], { radius: 9, color: "#0b63f3", fillColor: "#0b63f3", fillOpacity: 1 }).bindTooltip("You", { permanent: true, direction: "top" }).addTo(map);
    if (path.length < 2) map.setView([you.lat, you.lng], 14);
  }
  if (path.length >= 2) {
    const latLngs = path.map((point) => leaflet.latLng(point.lat, point.lng));
    leaflet.polyline(latLngs, { color: "#0b63f3", weight: 5 }).addTo(map);
    leaflet.circleMarker(latLngs[0], { radius: 8, color: "#0b63f3", fillColor: "#d7e7ff", fillOpacity: 1 }).bindTooltip("Pickup", { permanent: true, direction: "top" }).addTo(map);
    leaflet.circleMarker(latLngs[latLngs.length - 1], { radius: 8, color: "#10233a", fillColor: "#10b981", fillOpacity: 1 }).bindTooltip("Drop-off", { permanent: true, direction: "top" }).addTo(map);
    const driver = leaflet.circleMarker(latLngs[0], { radius: 8, color: "#92400e", fillColor: "#f59e0b", fillOpacity: 1, weight: 2 }).bindTooltip("Driver", { permanent: true, direction: "right" }).addTo(map);
    map.fitBounds(leaflet.latLngBounds(latLngs), { padding: [48, 48] });
    stop = animate(path, (point) => driver.setLatLng([point.lat, point.lng]));
  }
  const refresh = () => map.invalidateSize();
  window.setTimeout(refresh, 50);
  window.setTimeout(refresh, 300);
  window.addEventListener("resize", refresh);
  return () => {
    stop();
    window.removeEventListener("resize", refresh);
    map.remove();
  };
}

function animate(path: Point[], move: (point: Point) => void) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    move(path[0]);
    return () => {};
  }
  const started = performance.now();
  const duration = 28_000;
  let frame = 0;
  const step = (now: number) => {
    const progress = ((now - started) % duration) / duration;
    move(along(path, progress));
    frame = window.requestAnimationFrame(step);
  };
  frame = window.requestAnimationFrame(step);
  return () => window.cancelAnimationFrame(frame);
}

function along(path: Point[], progress: number) {
  if (path.length < 2) return path[0];
  const lengths: number[] = [];
  let total = 0;
  for (let index = 1; index < path.length; index += 1) {
    const length = haversine(path[index - 1], path[index]);
    lengths.push(length);
    total += length;
  }
  if (total === 0) return path[0];
  let remain = Math.min(1, Math.max(0, progress)) * total;
  for (let index = 0; index < lengths.length; index += 1) {
    if (remain <= lengths[index] || index === lengths.length - 1) {
      const share = lengths[index] === 0 ? 0 : remain / lengths[index];
      return {
        lat: path[index].lat + (path[index + 1].lat - path[index].lat) * share,
        lng: path[index].lng + (path[index + 1].lng - path[index].lng) * share,
      };
    }
    remain -= lengths[index];
  }
  return path[path.length - 1];
}

function haversine(a: Point, b: Point) {
  const radius = 6371;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * radius * Math.asin(Math.min(1, Math.sqrt(h)));
}

declare global {
  interface Window {
    google?: {
      maps: {
        Map: new (element: HTMLElement, options: object) => {
          fitBounds: (bounds: object, padding: number) => void;
          setCenter: (point: Point) => void;
          setZoom: (zoom: number) => void;
        };
        LatLngBounds: new () => { extend: (point: Point) => void };
        Polyline: new (options: object) => { setMap: (map: null) => void };
        Marker: new (options: object) => { setMap: (map: null) => void; setPosition: (point: Point) => void };
      };
    };
  }
}
