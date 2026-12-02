import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type LocationMatch = {
  city: string;
  area: string;
  postcodeDistrict: string;
};

let client: SupabaseClient | null | undefined;
const cache = new Map<string, { at: number; value: unknown }>();
const ttlMs = 10 * 60 * 1000;

function database() {
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  client = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  return client;
}

function clip(value: string) {
  return value.trim().replace(/\s+/g, " ").replace(/[%_\\]/g, "").slice(0, 80);
}

async function cached<T>(key: string, load: () => Promise<T>) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  if (cache.size > 500) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  return value;
}

async function call<T extends Record<string, string>>(key: string, load: (db: SupabaseClient) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  return cached(key, async () => {
    const db = database();
    if (!db) return [] as T[];
    const { data, error } = await load(db);
    if (error) throw new Error(error.message);
    return data ?? [];
  });
}

export async function listCities(query: string) {
  const q = clip(query);
  const rows = await call(q ? `cities:${q.toLowerCase()}` : "cities:", (db) => db.rpc("uk_cities", { q }));
  return rows.map((row) => row.city);
}

export async function listAreas(city: string, query: string) {
  const cityName = clip(city);
  if (!cityName) return [];
  const q = clip(query);
  const rows = await call(`areas:${cityName.toLowerCase()}:${q.toLowerCase()}`, (db) => db.rpc("uk_areas", { city_name: cityName, q }));
  return rows.map((row) => row.area);
}

export async function listPostcodeDistricts(city: string, area: string, query: string) {
  const cityName = clip(city);
  const areaName = clip(area);
  if (!cityName || !areaName) return [];
  const q = clip(query).toUpperCase();
  const rows = await call(`postcodes:${cityName.toLowerCase()}:${areaName.toLowerCase()}:${q}`, (db) =>
    db.rpc("uk_postcode_districts", { city_name: cityName, area_name: areaName, q }),
  );
  return rows.map((row) => row.postcode_district);
}

export async function searchLocations(query: string): Promise<LocationMatch[]> {
  const q = clip(query);
  if (q.length < 2) return [];
  const rows = await call(`search:${q.toLowerCase()}`, (db) => db.rpc("uk_location_search", { q }));
  return rows.map((row) => ({ city: row.city, area: row.area, postcodeDistrict: row.postcode_district }));
}

export async function locationPoint(city: string, area: string, postcode: string) {
  const db = database();
  if (!db) return null;
  let query = db.from("uk_locations").select("latitude, longitude").ilike("city", clip(city)).limit(40);
  if (area.trim()) query = query.ilike("area", clip(area));
  const district = clip(postcode).toUpperCase().split(" ")[0];
  if (district) query = query.eq("postcode_district", district);
  const { data, error } = await query;
  if (error || !data?.length) {
    const fallback = await db.from("uk_locations").select("latitude, longitude").ilike("city", clip(city)).limit(20);
    if (fallback.error || !fallback.data?.length) return null;
    return averagePoint(fallback.data);
  }
  return averagePoint(data);
}

function averagePoint(rows: { latitude: number | null; longitude: number | null }[]) {
  const points = rows.filter((row) => typeof row.latitude === "number" && typeof row.longitude === "number");
  if (!points.length) return null;
  const latitude = points.reduce((sum, row) => sum + Number(row.latitude), 0) / points.length;
  const longitude = points.reduce((sum, row) => sum + Number(row.longitude), 0) / points.length;
  return { latitude, longitude };
}

export async function locationExists(city: string, area: string, postcodeDistrict: string) {
  const db = database();
  if (!db) return true;
  const { count, error } = await db
    .from("uk_locations")
    .select("id", { count: "exact", head: true })
    .ilike("city", clip(city))
    .ilike("area", clip(area))
    .eq("postcode_district", clip(postcodeDistrict).toUpperCase());
  if (error) throw new Error(error.message);
  return (count ?? 0) > 0;
}
