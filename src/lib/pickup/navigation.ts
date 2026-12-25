export type TripStop = {
  label: string;
  address?: string;
  lat: number | null;
  lng: number | null;
};

export function stopQuery(stop: TripStop) {
  if (Number.isFinite(stop.lat) && Number.isFinite(stop.lng)) return `${stop.lat},${stop.lng}`;
  return (stop.address || stop.label).trim();
}

export function googleMapsDriveUrl(input: {
  destination: TripStop;
  waypoint?: TripStop | null;
  origin?: { lat: number; lng: number } | null;
}) {
  const url = new URL("https://www.google.com/maps/dir/");
  url.searchParams.set("api", "1");
  url.searchParams.set("travelmode", "driving");
  url.searchParams.set("dir_action", "navigate");
  if (input.origin) url.searchParams.set("origin", `${input.origin.lat},${input.origin.lng}`);
  url.searchParams.set("destination", stopQuery(input.destination));
  if (input.waypoint) url.searchParams.set("waypoints", stopQuery(input.waypoint));
  return url.toString();
}

export function asTripStop(value: unknown, fallback: string): TripStop | null {
  if (!value || typeof value !== "object") return null;
  const row = value as { label?: unknown; address?: unknown; lat?: unknown; lng?: unknown };
  const label = String(row.label || row.address || fallback).trim() || fallback;
  const lat = Number(row.lat);
  const lng = Number(row.lng);
  return {
    label,
    address: String(row.address || label),
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
  };
}
