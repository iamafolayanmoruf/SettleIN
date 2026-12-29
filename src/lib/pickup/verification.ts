import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";
import { pickupAdminClient } from "./admin-client";
import { listBookings, saveBooking } from "./store";
import type { DriverProfile } from "./types";

export type PartnerBadge = {
  verified: boolean;
  verifiedAt: string;
  verifiedBy: string;
  checksApproved: boolean;
  make: string;
  vehicleModel: string;
};

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export async function readPartnerBadge(partnerId: string): Promise<PartnerBadge | null> {
  if (!partnerId) return null;
  const service = createServiceClient();
  const client = service ?? (await createSupabaseServer());
  if (!client) return null;
  if (service) {
    const { data, error } = await service.from("profiles").select("partner_verified, partner_verified_at, partner_verified_by, verification_status").eq("id", partnerId).maybeSingle();
    if (error || !data) return null;
    const application = await service.from("partner_applications").select("payload").eq("user_id", partnerId).maybeSingle();
    const payload = (application.data?.payload ?? {}) as { driver?: { make?: string; model?: string } };
    return {
      verified: data.partner_verified === true,
      verifiedAt: text(data.partner_verified_at),
      verifiedBy: text(data.partner_verified_by),
      checksApproved: data.verification_status === "approved",
      make: text(payload.driver?.make),
      vehicleModel: text(payload.driver?.model),
    };
  }
  const badge = await client.rpc("partner_badge", { partner: partnerId });
  if (badge.error || !badge.data) return null;
  const row = (typeof badge.data === "string" ? JSON.parse(badge.data) : badge.data) as Record<string, unknown>;
  return {
    verified: row.verified === true,
    verifiedAt: "",
    verifiedBy: "",
    checksApproved: true,
    make: text(row.make),
    vehicleModel: text(row.model),
  };
}

export async function withLiveDriverBadge(driver: DriverProfile | null) {
  if (!driver?.partnerId) return driver;
  const badge = await readPartnerBadge(driver.partnerId);
  if (!badge) return driver;
  return {
    ...driver,
    verified: badge.verified,
    make: badge.make || driver.make,
    vehicleModel: badge.vehicleModel || driver.vehicleModel,
  };
}

export async function setPartnerVerified(partnerId: string, verified: boolean, adminEmail: string) {
  const admin = await pickupAdminClient();
  if (!admin) return { ok: false as const, message: "Partner verification is unavailable." };
  const service = createServiceClient();
  if (service) {
    const profile = await service.from("profiles").select("id, account_type, verification_status").eq("id", partnerId).maybeSingle();
    if (profile.error || !profile.data || profile.data.account_type !== "partner") return { ok: false as const, message: "That partner could not be found." };
    if (verified && profile.data.verification_status !== "approved") return { ok: false as const, message: "Approve the partner checks before granting the Verified Partner badge." };
    const saved = await service.from("profiles").update({
      partner_verified: verified,
      partner_verified_at: verified ? new Date().toISOString() : null,
      partner_verified_by: verified ? adminEmail : "",
    }).eq("id", partnerId);
    if (saved.error) return { ok: false as const, message: saved.error.message };
  } else {
    const result = await admin.rpc("set_partner_verified", { partner: partnerId, verified });
    if (result.error) return { ok: false as const, message: result.error.message };
  }
  const bookings = await listBookings();
  for (const booking of bookings) {
    if (booking.driver?.partnerId !== partnerId) continue;
    await saveBooking({ ...booking, driver: { ...booking.driver, verified } });
  }
  const badge = await readPartnerBadge(partnerId);
  return { ok: true as const, badge };
}
