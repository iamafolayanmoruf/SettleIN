import { airportById } from "./airports";
import type { Destination, PlaceSuggestion } from "./types";

const memory = new Map<string, { at: number; value: unknown }>();

function remember<T>(key: string, value: T, ttlMs = 10 * 60 * 1000) {
  memory.set(key, { at: Date.now() + ttlMs, value });
  return value;
}

function recall<T>(key: string): T | null {
  const hit = memory.get(key);
  if (!hit) return null;
  if (hit.at < Date.now()) {
    memory.delete(key);
    return null;
  }
  return hit.value as T;
}

function googleKey() {
  return process.env.GOOGLE_MAPS_API_KEY?.trim() || "";
}

const localPlaces: Destination[] = [
  place("local:manchester-uni", "University of Manchester", "Oxford Road, Manchester", "Manchester", "Greater Manchester", "M13 9PL", 53.466, -2.2331),
  place("local:imperial", "Imperial College London", "Exhibition Road, London", "London", "Greater London", "SW7 2AZ", 51.4988, -0.1749),
  place("local:ucl", "University College London", "Gower Street, London", "London", "Greater London", "WC1E 6BT", 51.5246, -0.134),
  place("local:edinburgh-uni", "University of Edinburgh", "Old College, Edinburgh", "Edinburgh", "City of Edinburgh", "EH8 9YL", 55.9472, -3.1867),
  place("local:birmingham-uni", "University of Birmingham", "Edgbaston, Birmingham", "Birmingham", "West Midlands", "B15 2TT", 52.4508, -1.9305),
  place("local:bristol-uni", "University of Bristol", "Beacon House, Bristol", "Bristol", "Bristol", "BS8 1QU", 51.4584, -2.603),
  place("local:glasgow-uni", "University of Glasgow", "University Avenue, Glasgow", "Glasgow", "Glasgow City", "G12 8QQ", 55.8721, -4.2882),
  place("local:fallowfield", "Student accommodation, Fallowfield", "Wilmslow Road, Manchester", "Manchester", "Greater Manchester", "M14 6HD", 53.4446, -2.2186),
  place("local:heathrow-hotel", "Premier Inn Heathrow", "Bath Road, Heathrow", "London", "Greater London", "UB7 0EB", 51.4816, -0.4454),
  place("local:gatwick-hotel", "Hilton London Gatwick", "South Terminal, Gatwick", "Crawley", "West Sussex", "RH6 0LL", 51.153, -0.1826),
  place("local:canary", "Canary Wharf", "Canada Square, London", "London", "Greater London", "E14 5AB", 51.5054, -0.0235),
  place("local:mediaCity", "MediaCityUK", "Blue, Salford", "Salford", "Greater Manchester", "M50 2EQ", 53.4722, -2.2974),
];

function place(id: string, label: string, address: string, city: string, county: string, postcode: string, lat: number, lng: number): Destination {
  return { id, label, address, city, county, postcode, lat, lng };
}

export async function searchPlaces(query: string): Promise<PlaceSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  if (q.length < 3 && !/^[A-Za-z]{1,2}\d/.test(q)) return [];
  const cached = recall<PlaceSuggestion[]>(`search:${q.toLowerCase()}`);
  if (cached) return cached;
  if (fullPostcode.test(q.replace(/\s+/g, ""))) {
    const addresses = await postcodeAddressSuggestions(q);
    if (addresses.length) return remember(`search:${q.toLowerCase()}`, addresses, 10 * 60 * 1000);
  }
  if (googleKey()) {
    try {
      const google = await googleAutocomplete(q);
      if (google.length) return remember(`search:${q.toLowerCase()}`, google);
    } catch {
      /* Fall through to the open address search. */
    }
  }
  const photon = await photonSearch(q);
  const postcodes = looksLikePostcodePrefix(q) ? await postcodeSuggestions(q) : [];
  const merged = uniqueSuggestions([...photon, ...postcodes]);
  if (merged.length) return remember(`search:${q.toLowerCase()}`, merged, 60 * 1000);
  const open = await nominatimSearch(q);
  if (open.length) return remember(`search:${q.toLowerCase()}`, uniqueSuggestions(open), 60 * 1000);
  return remember(`search:${q.toLowerCase()}`, await postcodeSuggestions(q), 60 * 1000);
}

function uniqueSuggestions(items: PlaceSuggestion[]) {
  const seen = new Set<string>();
  const next: PlaceSuggestion[] = [];
  for (const item of items) {
    const key = item.id || item.label;
    if (seen.has(key)) continue;
    seen.add(key);
    next.push(item);
  }
  return next.slice(0, 8);
}

export async function lookupDestination(id: string): Promise<Destination | null> {
  const cached = recall<Destination>(`place:${id}`);
  if (cached) return cached;
  const local = localPlaces.find((item) => item.id === id);
  if (local) return remember(`place:${id}`, local);
  if (id.startsWith("google:") && googleKey()) {
    const destination = await googleDetails(id.slice("google:".length));
    return destination ? remember(`place:${id}`, destination) : null;
  }
  if (id.startsWith("ideal:")) {
    try {
      const parsed = JSON.parse(decodeURIComponent(id.slice("ideal:".length))) as Partial<Destination>;
      if (parsed.lat == null || parsed.lng == null || !parsed.postcode) return null;
      const destination = place(id, parsed.label || parsed.address || parsed.postcode, parsed.address || parsed.label || parsed.postcode, parsed.city || "", parsed.county || "", parsed.postcode, parsed.lat, parsed.lng);
      return remember(`place:${id}`, destination);
    } catch {
      return null;
    }
  }
  if (id.startsWith("postcode:")) {
    const destination = await postcodeDestination(id.slice("postcode:".length));
    return destination ? remember(`place:${id}`, destination) : null;
  }
  if (id.startsWith("address:")) {
    const destination = await geocodeQuery(decodeURIComponent(id.slice("address:".length)));
    return destination ? remember(`place:${id}`, destination) : null;
  }
  if (id.startsWith("nominatim:")) {
    const destination = await nominatimLookup(id.slice("nominatim:".length));
    return destination ? remember(`place:${id}`, destination) : null;
  }
  if (id.startsWith("photon:")) {
    const destination = await photonLookup(id.slice("photon:".length));
    return destination ? remember(`place:${id}`, destination) : null;
  }
  if (id.startsWith("manual:")) {
    try {
      const parsed = JSON.parse(decodeURIComponent(id.slice("manual:".length))) as { address?: string; city?: string; postcode?: string };
      const destination = await geocodeManualAddress({
        address: parsed.address || "",
        city: parsed.city || "",
        postcode: parsed.postcode || "",
      });
      return destination ? remember(`place:${id}`, { ...destination, id }) : null;
    } catch {
      return null;
    }
  }
  return null;
}

export async function routeBetween(origin: { lat: number; lng: number; label: string }, destination: Destination, departure: Date | null) {
  const departureKey = departure ? departure.toISOString().slice(0, 16) : "now";
  const key = `route:${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}:${destination.lat.toFixed(4)},${destination.lng.toFixed(4)}:${departureKey}`;
  const cached = recall<{ miles: number; minutes: number; path: { lat: number; lng: number }[]; provider: "google" | "estimate" }>(key);
  if (cached) return cached;
  if (googleKey()) {
    try {
      const google = await googleRoute(origin, destination, departure);
      if (google) return remember(key, google);
    } catch {
      /* Use the road route below. */
    }
  }
  try {
    const road = await osrmRoute(origin, destination);
    if (road) return remember(key, road);
  } catch {
    /* Use the distance estimate below. */
  }
  const straight = milesBetween(origin, destination);
  const miles = Math.max(1, straight * 1.25);
  const speed = miles > 50 ? 50 : miles > 15 ? 34 : 22;
  const minutes = Math.max(8, (miles / speed) * 60);
  return remember(key, {
    miles,
    minutes,
    path: curve(origin, destination),
    provider: "estimate" as const,
  });
}

export async function geocodeQuery(query: string): Promise<Destination | null> {
  const q = query.trim();
  if (q.length < 3) return null;
  if (googleKey()) {
    const google = await googleGeocode(`${q}, United Kingdom`);
    if (google) {
      const parts = await geocodeComponents(`${q}, United Kingdom`);
      return place(`address:${encodeURIComponent(q)}`, google.label, google.label, parts.city, parts.county, parts.postcode, google.lat, google.lng);
    }
  }
  const compact = q.toUpperCase().replace(/\s+/g, "");
  if (q.trim().length <= 8 && fullPostcode.test(compact)) return postcodeDestination(compact);
  const photon = await photonSearch(q);
  const photonHit = photon[0] ? await lookupDestination(photon[0].id) : null;
  if (photonHit && isUkDestination(photonHit)) return photonHit;
  const hits = await nominatimSearch(q.toLowerCase().includes("united kingdom") ? q : `${q}, United Kingdom`);
  const first = hits[0] ? await lookupDestination(hits[0].id) : null;
  if (first && isUkDestination(first)) return first;
  const embedded = q.toUpperCase().match(fullPostcode);
  return embedded ? postcodeDestination(embedded[0]) : null;
}

export async function geocodeManualAddress(input: { address: string; city: string; postcode: string }): Promise<Destination | null> {
  const address = input.address.trim();
  const city = input.city.trim();
  const postcode = input.postcode.trim().toUpperCase();
  if (address.length < 3 || city.length < 2 || !fullPostcode.test(postcode.replace(/\s+/g, ""))) return null;
  const postcodeHit = await postcodeDestination(postcode);
  if (!postcodeHit) return null;
  const found = (await geocodeQuery(`${address}, ${city}, ${postcodeHit.postcode}, United Kingdom`)) || postcodeHit;
  if (!isUkDestination(found)) return null;
  const located = milesBetween(found, postcodeHit) <= 12 ? found : postcodeHit;
  const formatted = postcodeHit.postcode;
  return {
    ...located,
    id: `manual:${encodeURIComponent(JSON.stringify({ address, city, postcode: formatted }))}`,
    label: address,
    address: `${address}, ${city}, ${formatted}`,
    city,
    postcode: formatted,
  };
}

function isUkDestination(destination: Destination) {
  return destination.lat >= 49.8 && destination.lat <= 60.9 && destination.lng >= -8.7 && destination.lng <= 1.8;
}

const fullPostcode = /\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i;

type IdealAddress = {
  line_1?: string;
  line_2?: string;
  line_3?: string;
  post_town?: string;
  postcode?: string;
  county?: string;
  latitude?: number;
  longitude?: number;
  organisation_name?: string;
};

async function postcodeAddressSuggestions(query: string): Promise<PlaceSuggestion[]> {
  const compact = query.toUpperCase().replace(/\s+/g, "");
  try {
    const licensed = await idealPostcodeAddresses(compact);
    if (licensed.length) return licensed;
  } catch {
    /* Use the open address sources below. */
  }
  const [open, sold] = await Promise.all([overpassAddresses(compact), landRegistryAddresses(compact)]);
  return uniqueSuggestions([...open, ...sold]);
}

async function idealPostcodeAddresses(compact: string): Promise<PlaceSuggestion[]> {
  const key = process.env.IDEAL_POSTCODES_API_KEY?.trim() || "ak_test";
  const collected: IdealAddress[] = [];
  let page = 0;
  let total = 1;
  while (collected.length < total && page < 4) {
    const url = new URL(`https://api.ideal-postcodes.co.uk/v1/postcodes/${encodeURIComponent(compact)}`);
    url.searchParams.set("api_key", key);
    url.searchParams.set("page", String(page));
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return [];
    const body = (await response.json()) as { result?: IdealAddress[]; total?: number };
    const pageRows = body.result ?? [];
    total = body.total ?? pageRows.length;
    collected.push(...pageRows);
    if (!pageRows.length) break;
    page += 1;
  }
  return collected
    .map((row) => idealSuggestion(row))
    .filter((item): item is PlaceSuggestion => Boolean(item))
    .sort((left, right) => left.label.localeCompare(right.label, "en", { numeric: true }));
}

function idealSuggestion(row: IdealAddress): PlaceSuggestion | null {
  if (row.latitude == null || row.longitude == null || !row.postcode) return null;
  const lines = [row.line_1, row.line_2, row.line_3].filter((line): line is string => Boolean(line && !line.includes(row.postcode || "")));
  const label = lines.join(", ") || row.organisation_name || row.postcode;
  const city = row.post_town || "";
  const destination = place("ideal", label, [label, city, row.postcode].filter(Boolean).join(", "), city, row.county || "", row.postcode, row.latitude, row.longitude);
  const id = `ideal:${encodeURIComponent(JSON.stringify({ label: destination.label, address: destination.address, city, county: destination.county, postcode: destination.postcode, lat: destination.lat, lng: destination.lng }))}`;
  return { id, label, secondary: [city, row.postcode].filter(Boolean).join(", ") };
}

async function overpassAddresses(compact: string): Promise<PlaceSuggestion[]> {
  const spaced = compact.replace(/^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})$/, "$1 $2");
  const query = `[out:json][timeout:20];(node["addr:postcode"="${spaced}"];way["addr:postcode"="${spaced}"];);out center tags;`;
  const response = await fetch("https://overpass.kumi.systems/api/interpreter", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "SettlingIN/1.0 (hello@settlingin.uk)" },
    body: `data=${encodeURIComponent(query)}`,
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) return [];
  const body = (await response.json()) as {
    elements?: { type?: string; id?: number; lat?: number; lon?: number; center?: { lat?: number; lon?: number }; tags?: Record<string, string> }[];
  };
  const suggestions: PlaceSuggestion[] = [];
  for (const element of body.elements ?? []) {
    const tags = element.tags ?? {};
    const lat = element.lat ?? element.center?.lat;
    const lng = element.lon ?? element.center?.lon;
    if (lat == null || lng == null) continue;
    const premise = [tags["addr:unit"], tags["addr:flats"], tags["addr:housename"], tags["addr:housenumber"], tags.name].filter(Boolean);
    const street = tags["addr:street"] || "";
    const label = [...new Set([...premise, street])].filter(Boolean).join(", ");
    if (!label) continue;
    const city = tags["addr:city"] || tags["addr:town"] || "";
    const destination = place("ideal", label, [label, city, spaced].filter(Boolean).join(", "), city, "", spaced, lat, lng);
    suggestions.push({
      id: `ideal:${encodeURIComponent(JSON.stringify({ label, address: destination.address, city, county: "", postcode: spaced, lat, lng }))}`,
      label,
      secondary: [city, spaced].filter(Boolean).join(", "),
    });
  }
  return suggestions.sort((left, right) => left.label.localeCompare(right.label, "en", { numeric: true }));
}

async function landRegistryAddresses(compact: string): Promise<PlaceSuggestion[]> {
  const spaced = compact.replace(/^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})$/, "$1 $2");
  const sparql = `PREFIX lrcommon: <http://landregistry.data.gov.uk/def/common/> SELECT DISTINCT ?paon ?saon ?street ?town WHERE { ?addr lrcommon:postcode "${spaced}" . OPTIONAL { ?addr lrcommon:paon ?paon } OPTIONAL { ?addr lrcommon:saon ?saon } OPTIONAL { ?addr lrcommon:street ?street } OPTIONAL { ?addr lrcommon:town ?town } } LIMIT 200`;
  const url = new URL("https://landregistry.data.gov.uk/landregistry/query");
  url.searchParams.set("query", sparql);
  const response = await fetch(url, { headers: { Accept: "application/sparql-results+json" }, signal: AbortSignal.timeout(8000) });
  if (!response.ok) return [];
  const body = (await response.json()) as { results?: { bindings?: Record<string, { value?: string }>[] } };
  const centre = await postcodeDestination(compact);
  if (!centre) return [];
  return (body.results?.bindings ?? []).flatMap((row) => {
    const value = (key: string) => row[key]?.value?.trim() || "";
    const label = [value("saon"), value("paon"), value("street")].filter(Boolean).join(", ");
    if (!label) return [];
    const city = value("town");
    const destination = place("ideal", label, [label, city, spaced].filter(Boolean).join(", "), city, centre.county, spaced, centre.lat, centre.lng);
    return [{
      id: `ideal:${encodeURIComponent(JSON.stringify({ label, address: destination.address, city, county: centre.county, postcode: spaced, lat: centre.lat, lng: centre.lng }))}`,
      label,
      secondary: [city, spaced].filter(Boolean).join(", "),
    }];
  });
}

async function postcodeSuggestions(query: string): Promise<PlaceSuggestion[]> {
  const spaced = query.trim().toUpperCase().replace(/\s+/g, " ");
  const compact = spaced.replace(/\s+/g, "");
  try {
    if (fullPostcode.test(compact)) {
      const found = await postcodeDestination(compact);
      return found ? [{ id: found.id, label: found.postcode, secondary: [found.city, found.county].filter(Boolean).join(", ") }] : [];
    }
    if (!looksLikePostcodePrefix(spaced)) return [];
    const response = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(spaced)}/autocomplete`, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) return [];
    const body = (await response.json()) as { result?: string[] | null };
    return (body.result ?? [])
      .filter((postcode) => postcodeMatchesPrefix(spaced, postcode))
      .slice(0, 8)
      .map((postcode) => ({
        id: `postcode:${postcode.replace(/\s+/g, "")}`,
        label: postcode,
        secondary: "UK postcode",
      }));
  } catch {
    return [];
  }
}

function outwardCode(postcode: string) {
  return postcode.toUpperCase().replace(/\s+/g, "").replace(/\d[A-Z]{2}$/, "");
}

function looksLikePostcodePrefix(query: string) {
  return /^[A-Z]{1,2}\d[A-Z\d]?(?:\s*\d[A-Z]{0,2})?$/i.test(query.trim());
}

function postcodeMatchesPrefix(typed: string, candidate: string) {
  const prefix = typed.trim().toUpperCase().replace(/\s+/g, " ");
  const postcode = candidate.trim().toUpperCase().replace(/\s+/g, " ");
  if (prefix.includes(" ")) return postcode.startsWith(prefix);
  return postcode.replace(/\s+/g, "").startsWith(prefix.replace(/\s+/g, ""));
}

async function postcodeDestination(code: string): Promise<Destination | null> {
  const compact = code.toUpperCase().replace(/\s+/g, "");
  const response = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(compact)}`, { signal: AbortSignal.timeout(6000) });
  if (!response.ok) return null;
  const body = (await response.json()) as {
    result?: { postcode?: string; latitude?: number; longitude?: number; admin_district?: string; region?: string; parish?: string; admin_ward?: string };
  };
  const result = body.result;
  if (!result?.postcode || result.latitude == null || result.longitude == null) return null;
  const city = result.admin_district || result.parish || "";
  const nearby = await reverseAddress(result.latitude, result.longitude, result.postcode);
  const street = nearby?.label && nearby.label !== result.postcode ? nearby.label : "";
  const town = city || nearby?.city || "";
  const address = street ? `${street}, ${town}, ${result.postcode}` : `${result.postcode}${town ? `, ${town}` : ""}`;
  return place(`postcode:${compact}`, street || result.postcode, address, town, result.region || "", result.postcode, result.latitude, result.longitude);
}

async function osrmRoute(origin: { lat: number; lng: number }, destination: Destination) {
  const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) return null;
  const body = (await response.json()) as { routes?: { distance?: number; duration?: number; geometry?: { coordinates?: [number, number][] } }[] };
  const route = body.routes?.[0];
  const coordinates = route?.geometry?.coordinates;
  if (!route?.distance || !route.duration || !coordinates?.length) return null;
  return {
    miles: route.distance / 1609.344,
    minutes: route.duration / 60,
    path: sample(coordinates.map(([lng, lat]) => ({ lat, lng })), 120),
    provider: "estimate" as const,
  };
}

export async function originForAirport(airportId: string, airportOther: string) {
  if (airportId !== "OTHER") {
    const airport = airportById(airportId);
    if (!airport) return null;
    return { lat: airport.lat, lng: airport.lng, label: `${airport.name} (${airport.code})` };
  }
  const query = airportOther.trim();
  if (query.length < 3) return null;
  if (googleKey()) {
    const geocoded = await googleGeocode(`${query} airport, United Kingdom`);
    if (geocoded) return geocoded;
  }
  const hits = await nominatimSearch(`${query} airport`);
  const first = hits[0] ? await lookupDestination(hits[0].id) : null;
  if (!first) return null;
  return { lat: first.lat, lng: first.lng, label: first.label };
}

async function googleAutocomplete(input: string): Promise<PlaceSuggestion[]> {
  const response = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": googleKey(),
    },
    body: JSON.stringify({ input, includedRegionCodes: ["gb"], languageCode: "en" }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return [];
  const body = (await response.json()) as {
    suggestions?: { placePrediction?: { placeId?: string; text?: { text?: string }; structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } } } }[];
  };
  return (body.suggestions ?? [])
    .map((item) => item.placePrediction)
    .filter((item): item is NonNullable<typeof item> => Boolean(item?.placeId))
    .map((item) => ({
      id: `google:${item.placeId}`,
      label: item.structuredFormat?.mainText?.text || item.text?.text || "Address",
      secondary: item.structuredFormat?.secondaryText?.text || item.text?.text || "United Kingdom",
    }));
}

async function googleDetails(placeId: string): Promise<Destination | null> {
  const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
    headers: {
      "X-Goog-Api-Key": googleKey(),
      "X-Goog-FieldMask": "id,displayName,formattedAddress,location,addressComponents",
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return null;
  const body = (await response.json()) as {
    displayName?: { text?: string };
    formattedAddress?: string;
    location?: { latitude?: number; longitude?: number };
    addressComponents?: { longText?: string; shortText?: string; types?: string[] }[];
  };
  if (body.location?.latitude == null || body.location.longitude == null) return null;
  const parts = readComponents(body.addressComponents ?? []);
  let destination = place(
    `google:${placeId}`,
    body.displayName?.text || parts.line || "Destination",
    body.formattedAddress || parts.line,
    parts.city,
    parts.county,
    parts.postcode,
    body.location.latitude,
    body.location.longitude,
  );
  if (!destination.postcode && destination.address) {
    const geocoded = await googleGeocode(destination.address);
    if (geocoded) {
      const again = await geocodeComponents(destination.address);
      destination = { ...destination, postcode: again.postcode || destination.postcode, city: destination.city || again.city, county: destination.county || again.county };
    }
  }
  return destination;
}

async function googleGeocode(address: string) {
  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("address", address);
  url.searchParams.set("components", "country:GB");
  url.searchParams.set("key", googleKey());
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) return null;
  const body = (await response.json()) as { results?: { formatted_address?: string; geometry?: { location?: { lat?: number; lng?: number } } }[] };
  const hit = body.results?.[0];
  if (hit?.geometry?.location?.lat == null || hit.geometry.location.lng == null) return null;
  return { lat: hit.geometry.location.lat, lng: hit.geometry.location.lng, label: hit.formatted_address || address };
}

async function geocodeComponents(address: string) {
  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("address", address);
  url.searchParams.set("components", "country:GB");
  url.searchParams.set("key", googleKey());
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) return { city: "", county: "", postcode: "" };
  const body = (await response.json()) as {
    results?: { address_components?: { long_name: string; types: string[] }[] }[];
  };
  const components = body.results?.[0]?.address_components ?? [];
  const read = (type: string) => components.find((item) => item.types.includes(type))?.long_name ?? "";
  return {
    city: read("postal_town") || read("locality"),
    county: read("administrative_area_level_2"),
    postcode: read("postal_code"),
  };
}

async function googleRoute(
  origin: { lat: number; lng: number },
  destination: Destination,
  departure: Date | null,
) {
  const matrixUrl = new URL("https://maps.googleapis.com/maps/api/distancematrix/json");
  matrixUrl.searchParams.set("origins", `${origin.lat},${origin.lng}`);
  matrixUrl.searchParams.set("destinations", `${destination.lat},${destination.lng}`);
  matrixUrl.searchParams.set("mode", "driving");
  matrixUrl.searchParams.set("units", "imperial");
  if (departure) matrixUrl.searchParams.set("departure_time", String(Math.floor(Math.max(departure.getTime(), Date.now()) / 1000)));
  matrixUrl.searchParams.set("key", googleKey());

  const directionsUrl = new URL("https://maps.googleapis.com/maps/api/directions/json");
  directionsUrl.searchParams.set("origin", `${origin.lat},${origin.lng}`);
  directionsUrl.searchParams.set("destination", `${destination.lat},${destination.lng}`);
  directionsUrl.searchParams.set("mode", "driving");
  if (departure) directionsUrl.searchParams.set("departure_time", String(Math.floor(Math.max(departure.getTime(), Date.now()) / 1000)));
  directionsUrl.searchParams.set("key", googleKey());

  const [matrixResponse, directionsResponse] = await Promise.all([
    fetch(matrixUrl, { signal: AbortSignal.timeout(8000) }),
    fetch(directionsUrl, { signal: AbortSignal.timeout(8000) }),
  ]);
  const matrix = matrixResponse.ok
    ? ((await matrixResponse.json()) as {
        rows?: { elements?: { status?: string; distance?: { value?: number }; duration?: { value?: number }; duration_in_traffic?: { value?: number } }[] }[];
      })
    : null;
  const directions = directionsResponse.ok
    ? ((await directionsResponse.json()) as {
        routes?: { overview_polyline?: { points?: string }; legs?: { distance?: { value?: number }; duration?: { value?: number } }[] }[];
      })
    : null;
  const element = matrix?.rows?.[0]?.elements?.[0];
  const leg = directions?.routes?.[0]?.legs?.[0];
  const meters = element?.status === "OK" ? element.distance?.value : leg?.distance?.value;
  const seconds = element?.status === "OK" ? element.duration_in_traffic?.value || element.duration?.value : leg?.duration?.value;
  if (!meters || !seconds) return null;
  const encoded = directions?.routes?.[0]?.overview_polyline?.points;
  const path = encoded ? decodePolyline(encoded) : curve(origin, destination);
  return {
    miles: meters / 1609.344,
    minutes: seconds / 60,
    path: sample(path, 80),
    provider: "google" as const,
  };
}

type NominatimHit = {
  place_id: number;
  osm_type: string;
  osm_id: number;
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
  address?: Record<string, string>;
};

type PhotonFeature = {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_type?: string;
    osm_id?: number;
    osm_value?: string;
    name?: string;
    housenumber?: string;
    street?: string;
    postcode?: string;
    city?: string;
    district?: string;
    county?: string;
    state?: string;
    countrycode?: string;
  };
};

async function photonSearch(query: string): Promise<PlaceSuggestion[]> {
  const url = new URL("https://photon.komoot.io/api/");
  url.searchParams.set("q", query);
  url.searchParams.set("limit", "8");
  url.searchParams.set("lang", "en");
  url.searchParams.set("bbox", "-8.6,49.8,1.8,60.9");
  const response = await fetch(url, {
    headers: { "User-Agent": "SettlingIN/1.0 (hello@settlingin.uk)" },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return [];
  const body = (await response.json()) as { features?: PhotonFeature[] };
  const suggestions: PlaceSuggestion[] = [];
  for (const feature of body.features ?? []) {
    const props = feature.properties ?? {};
    if (props.countrycode && props.countrycode !== "GB") continue;
    const coords = feature.geometry?.coordinates;
    const postcode = props.postcode || (props.osm_value === "postcode" ? props.name || "" : "");
    const street = [props.housenumber, props.street].filter(Boolean).join(" ");
    const label = props.osm_value === "postcode" ? postcode || props.name || "" : street || props.name || postcode;
    if (!label) continue;
    const city = props.city || props.district || "";
    const id = props.osm_value === "postcode" && postcode
      ? `postcode:${postcode.replace(/\s+/g, "")}`
      : props.osm_type && props.osm_id
        ? `nominatim:${props.osm_type}${props.osm_id}`
        : coords
          ? `photon:${coords[1]},${coords[0]},${encodeURIComponent(label)}`
          : "";
    if (!id) continue;
    suggestions.push({
      id,
      label,
      secondary: props.osm_value === "postcode"
        ? [props.district, city, props.county].filter(Boolean).join(" · ") || "United Kingdom"
        : [props.name && props.name !== label ? props.name : "", city, postcode].filter(Boolean).join(" · ") || "United Kingdom",
    });
  }
  return suggestions.slice(0, 8);
}

async function photonLookup(value: string): Promise<Destination | null> {
  const [latText, lngText, labelText] = value.split(",");
  const lat = Number(latText);
  const lng = Number(lngText);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const label = decodeURIComponent(labelText || "Destination");
  const nearby = await reverseAddress(lat, lng);
  return {
    id: `photon:${value}`,
    label: nearby?.label || label,
    address: nearby?.address || label,
    city: nearby?.city || "",
    county: "",
    postcode: nearby?.postcode || "",
    lat,
    lng,
  };
}

async function reverseAddress(lat: number, lng: number, expectedPostcode?: string) {
  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lng));
  const response = await fetch(url, { headers: { "User-Agent": "SettlingIN/1.0 (hello@settlingin.uk)" }, signal: AbortSignal.timeout(8000) });
  if (!response.ok) return null;
  const hit = (await response.json()) as NominatimHit;
  const address = hit.address ?? {};
  const postcode = address.postcode || "";
  if (expectedPostcode && postcode && outwardCode(postcode) !== outwardCode(expectedPostcode)) return null;
  const line = [address.house_number, address.road].filter(Boolean).join(" ");
  return {
    label: line || hit.display_name?.split(",")[0] || postcode,
    address: hit.display_name || line,
    city: address.city || address.town || address.village || address.hamlet || "",
    postcode,
  };
}

async function nominatimSearch(query: string): Promise<PlaceSuggestion[]> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("countrycodes", "gb");
  url.searchParams.set("limit", "6");
  url.searchParams.set("q", query);
  const response = await fetch(url, { headers: { "User-Agent": "SettlingIN/1.0 (hello@settlingin.uk)" }, signal: AbortSignal.timeout(8000) });
  if (!response.ok) return [];
  const body = (await response.json()) as NominatimHit[];
  return body.map((hit) => ({
    id: `nominatim:${hit.osm_type.slice(0, 1).toUpperCase()}${hit.osm_id}`,
    label: hit.name || hit.display_name.split(",")[0],
    secondary: hit.display_name,
  }));
}

async function nominatimLookup(osmId: string): Promise<Destination | null> {
  const url = new URL("https://nominatim.openstreetmap.org/lookup");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("osm_ids", osmId);
  const response = await fetch(url, { headers: { "User-Agent": "SettlingIN/1.0 (hello@settlingin.uk)" }, signal: AbortSignal.timeout(8000) });
  if (!response.ok) return null;
  const body = (await response.json()) as NominatimHit[];
  const hit = body[0];
  if (!hit) return null;
  const address = hit.address ?? {};
  return {
    id: `nominatim:${osmId}`,
    label: hit.name || hit.display_name.split(",")[0],
    address: hit.display_name,
    city: address.city || address.town || address.village || address.hamlet || "",
    county: address.state_district || address.county || address.state || "",
    postcode: address.postcode || "",
    lat: Number(hit.lat),
    lng: Number(hit.lon),
  };
}

function readComponents(components: { longText?: string; types?: string[] }[]) {
  const read = (...types: string[]) => components.find((item) => types.some((type) => item.types?.includes(type)))?.longText ?? "";
  return {
    line: [read("street_number"), read("route")].filter(Boolean).join(" "),
    city: read("postal_town", "locality"),
    county: read("administrative_area_level_2"),
    postcode: read("postal_code"),
  };
}

function milesBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const radius = 3958.8;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * radius * Math.asin(Math.min(1, Math.sqrt(h)));
}

function curve(origin: { lat: number; lng: number }, destination: { lat: number; lng: number }) {
  const midLat = (origin.lat + destination.lat) / 2;
  const midLng = (origin.lng + destination.lng) / 2;
  const bendLat = midLat + (destination.lng - origin.lng) * 0.08;
  const bendLng = midLng - (destination.lat - origin.lat) * 0.08;
  const points = [origin];
  for (let step = 1; step < 7; step += 1) {
    const t = step / 7;
    const lat = (1 - t) ** 2 * origin.lat + 2 * (1 - t) * t * bendLat + t ** 2 * destination.lat;
    const lng = (1 - t) ** 2 * origin.lng + 2 * (1 - t) * t * bendLng + t ** 2 * destination.lng;
    points.push({ lat, lng });
  }
  points.push(destination);
  return points;
}

function sample<T>(points: T[], max: number) {
  if (points.length <= max) return points;
  const next: T[] = [];
  for (let index = 0; index < max; index += 1) {
    next.push(points[Math.round((index * (points.length - 1)) / (max - 1))]);
  }
  return next;
}

function decodePolyline(encoded: string) {
  const points: { lat: number; lng: number }[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte = 0;
    do {
      byte = encoded.charCodeAt(index) - 63;
      index += 1;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index) - 63;
      index += 1;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    points.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return points;
}
