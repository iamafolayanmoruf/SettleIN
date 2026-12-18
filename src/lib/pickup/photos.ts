import type { SupabaseClient } from "@supabase/supabase-js";
import type { DriverProfile } from "./types";

export async function withDriverPhotos(supabase: SupabaseClient | null, driver: DriverProfile | null) {
  if (!driver) return driver;
  return {
    ...driver,
    photoUrl: await signPhoto(supabase, driver.photoPath, driver.photoUrl),
    carPhotoUrl: await signPhoto(supabase, driver.carPhotoPath, driver.carPhotoUrl),
  };
}

async function signPhoto(supabase: SupabaseClient | null, path?: string, current?: string) {
  if (current?.startsWith("http")) return current;
  if (!supabase || !path) return current || "";
  const signed = await supabase.storage.from("driver-documents").createSignedUrl(path, 60 * 60 * 24 * 7);
  return signed.data?.signedUrl || current || "";
}
