"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatMiles, formatMinutes } from "@/lib/pickup/money";
import { googleMapsDriveUrl, type TripStop } from "@/lib/pickup/navigation";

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

export function DriverTripNav({ jobId, pickup, dropoff }: { jobId: string; pickup: TripStop | null; dropoff: TripStop | null }) {
  const node = useRef<HTMLDivElement>(null);
  const [here, setHere] = useState<Point | null>(null);
  const [route, setRoute] = useState<TripRoute | null>(null);
  const [message, setMessage] = useState("");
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
        const drawFallback = () => drawLeaflet(element, points, you, pickupMark, dropoffMark).then((cleanup) => {
          if (cancelled) cleanup();
          else remove = cleanup;
        });
        if (googleKey && window.google?.maps) {
          remove = drawGoogle(element, points, you, pickupMark, dropoffMark);
          return;
        }
        if (googleKey) {
          const script = document.createElement("script");
          script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(googleKey)}`;
          script.async = true;
          script.onload = () => {
            if (!cancelled) remove = drawGoogle(element, points, you, pickupMark, dropoffMark);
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
    <section className="grid gap-3 rounded-[1.25rem] border border-border bg-card p-4">
      <div>
        <p className="text-xs font-semibold text-primary">Google Maps navigation</p>
        <h4 className="mt-1 font-semibold">Best driving route for this trip</h4>
        <p className="mt-1 text-sm leading-6 text-muted">Pickup at {pickupStop.label}. Drop-off at {dropoffStop.address || dropoffStop.label}. Google Maps uses live traffic to choose the route.</p>
      </div>
      <div ref={node} className="h-64 w-full overflow-hidden rounded-2xl border border-border bg-surface md:h-80" />
      {route ? (
        <div className="grid grid-cols-2 gap-3 text-sm">
          <p>
            <span className="block text-muted">Trip distance</span>
            <span className="font-semibold">{formatMiles(route.miles)}</span>
          </p>
          <p>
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
  });
  const bounds = new maps.LatLngBounds();
  if (you) {
    new maps.Marker({ position: you, map, title: "You" });
    bounds.extend(you);
  }
  if (pickup.lat != null && pickup.lng != null) {
    const point = { lat: pickup.lat, lng: pickup.lng };
    new maps.Marker({ position: point, map, title: pickup.label });
    bounds.extend(point);
  }
  if (dropoff.lat != null && dropoff.lng != null) {
    const point = { lat: dropoff.lat, lng: dropoff.lng };
    new maps.Marker({ position: point, map, title: dropoff.label });
    bounds.extend(point);
  }
  if (path.length >= 2) new maps.Polyline({ path, strokeColor: "#0b63f3", strokeWeight: 5, map });
  path.forEach((point) => bounds.extend(point));
  map.fitBounds(bounds, 40);
  return () => {};
}

async function drawLeaflet(element: HTMLDivElement, path: Point[], you: Point | null, pickup: TripStop, dropoff: TripStop) {
  const leaflet = await import("leaflet");
  const focus = you ?? path[0] ?? { lat: pickup.lat ?? 51.5074, lng: pickup.lng ?? -0.1278 };
  const map = leaflet.map(element, { zoomControl: true, attributionControl: true, scrollWheelZoom: true }).setView([focus.lat, focus.lng], 11);
  leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap", maxZoom: 18 }).addTo(map);
  const marks: [number, number][] = [];
  if (you) {
    leaflet.circleMarker([you.lat, you.lng], { radius: 8, color: "#0b63f3", fillColor: "#0b63f3", fillOpacity: 1 }).bindTooltip("You", { permanent: true, direction: "top" }).addTo(map);
    marks.push([you.lat, you.lng]);
  }
  if (pickup.lat != null && pickup.lng != null) {
    leaflet.circleMarker([pickup.lat, pickup.lng], { radius: 8, color: "#0b63f3", fillColor: "#d7e7ff", fillOpacity: 1 }).bindTooltip("Pickup", { permanent: true, direction: "top" }).addTo(map);
    marks.push([pickup.lat, pickup.lng]);
  }
  if (dropoff.lat != null && dropoff.lng != null) {
    leaflet.circleMarker([dropoff.lat, dropoff.lng], { radius: 8, color: "#10233a", fillColor: "#10b981", fillOpacity: 1 }).bindTooltip("Drop-off", { permanent: true, direction: "top" }).addTo(map);
    marks.push([dropoff.lat, dropoff.lng]);
  }
  if (path.length >= 2) {
    const latLngs = path.map((point) => leaflet.latLng(point.lat, point.lng));
    leaflet.polyline(latLngs, { color: "#0b63f3", weight: 5 }).addTo(map);
    latLngs.forEach((point) => marks.push([point.lat, point.lng]));
  }
  if (marks.length > 1) map.fitBounds(leaflet.latLngBounds(marks), { padding: [28, 28] });
  const refresh = () => map.invalidateSize();
  window.setTimeout(refresh, 50);
  window.setTimeout(refresh, 300);
  window.addEventListener("resize", refresh);
  return () => {
    window.removeEventListener("resize", refresh);
    map.remove();
  };
}

type GoogleMapsApi = {
  Map: new (element: HTMLElement, options: object) => {
    fitBounds: (bounds: object, padding: number) => void;
  };
  LatLngBounds: new () => { extend: (point: Point) => void };
  Polyline: new (options: object) => void;
  Marker: new (options: object) => void;
};
