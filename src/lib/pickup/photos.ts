import type { SupabaseClient } from "@supabase/supabase-js";
import type { DriverProfile } from "./types";
import { withLiveDriverBadge } from "./verification";

export async function withDriverPhotos(supabase: SupabaseClient | null, driver: DriverProfile | null) {
  if (!driver) return driver;
  const live = await withLiveDriverBadge(driver);
  if (!live) return live;
  return {
    ...live,
    photoUrl: await signPhoto(supabase, live.photoPath, live.photoUrl),
    carPhotoUrl: await signPhoto(supabase, live.carPhotoPath, live.carPhotoUrl),
  };
}

async function signPhoto(supabase: SupabaseClient | null, path?: string, current?: string) {
  if (current?.startsWith("http")) return current;
  if (!supabase || !path) return current || "";
  const signed = await supabase.storage.from("driver-documents").createSignedUrl(path, 60 * 60 * 24 * 7);
  return signed.data?.signedUrl || current || "";
}
