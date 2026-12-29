export type MapPoint = { lat: number; lng: number };

export const googleMapStyle = [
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

let loading: Promise<void> | null = null;

export function loadGoogleMaps(key: string) {
  if (typeof window === "undefined") return Promise.reject(new Error("Google Maps needs a browser."));
  if (window.google?.maps) return Promise.resolve();
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}`;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        loading = null;
        reject(new Error("Google Maps failed to load"));
      };
      document.head.appendChild(script);
    });
  }
  return loading;
}

export function googlePin(color: string, letter: string) {
  const maps = window.google?.maps as GoogleMapsApi | undefined;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="46" viewBox="0 0 36 46"><path d="M18 1c8.3 0 15 6.6 15 14.8 0 10.4-15 28.2-15 28.2S3 26.2 3 15.8C3 7.6 9.7 1 18 1z" fill="${color}" stroke="#fff" stroke-width="2"/><circle cx="18" cy="16" r="7.2" fill="#fff"/><text x="18" y="19.5" text-anchor="middle" font-size="10" font-family="Arial" font-weight="700" fill="${color}">${letter}</text></svg>`;
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: maps?.Size ? new maps.Size(36, 46) : { width: 36, height: 46 },
    anchor: maps?.Point ? new maps.Point(18, 46) : { x: 18, y: 46 },
  };
}

export type GoogleMapHandle = {
  fitBounds: (bounds: object, padding: number) => void;
  setCenter: (point: MapPoint) => void;
  setZoom: (zoom: number) => void;
  panTo: (point: MapPoint) => void;
};

export type GoogleMapsApi = {
  Map: new (element: HTMLElement, options: object) => GoogleMapHandle;
  LatLngBounds: new () => { extend: (point: MapPoint) => void };
  Polyline: new (options: object) => { setMap: (map: null) => void };
  Marker: new (options: object) => { setMap: (map: null) => void; setPosition: (point: MapPoint) => void };
  Size?: new (width: number, height: number) => object;
  Point?: new (x: number, y: number) => object;
  TrafficLayer?: new () => { setMap: (map: GoogleMapHandle | null) => void };
};

declare global {
  interface Window {
    google?: { maps: GoogleMapsApi };
  }
}
