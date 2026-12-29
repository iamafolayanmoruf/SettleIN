import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";

export async function pickupAdminClient() {
  return createServiceClient() ?? (await createSupabaseServer());
}
