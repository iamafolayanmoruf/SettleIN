import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServiceClient } from "@/lib/supabase/server";

export type AdminSettings = {
  platformName: string;
  maintenance: boolean;
  commissionPercent: number;
  partnerApprovalRequired: boolean;
  aiEnabled: boolean;
  contactEmail: string;
  banner: string;
  referralEnabled: boolean;
  socials: string;
  termsNote: string;
};

export const defaultSettings: AdminSettings = {
  platformName: "SettlingIN",
  maintenance: false,
  commissionPercent: 10,
  partnerApprovalRequired: true,
  aiEnabled: true,
  contactEmail: "hello@settlingin.uk",
  banner: "",
  referralEnabled: false,
  socials: "",
  termsNote: "",
};

async function settingsFile() {
  const preferred = path.join(process.cwd(), "data");
  try {
    await mkdir(preferred, { recursive: true });
    return path.join(preferred, "admin-settings.json");
  } catch {
    const fallback = path.join(tmpdir(), "settlingin-admin");
    await mkdir(fallback, { recursive: true });
    return path.join(fallback, "admin-settings.json");
  }
}

function normalize(parsed: Partial<AdminSettings>): AdminSettings {
  return {
    platformName: typeof parsed.platformName === "string" && parsed.platformName.trim() ? parsed.platformName.trim().slice(0, 60) : defaultSettings.platformName,
    maintenance: parsed.maintenance === true,
    commissionPercent: Number.isFinite(parsed.commissionPercent) ? Math.min(50, Math.max(0, Number(parsed.commissionPercent))) : defaultSettings.commissionPercent,
    partnerApprovalRequired: parsed.partnerApprovalRequired !== false,
    aiEnabled: parsed.aiEnabled !== false,
    contactEmail: typeof parsed.contactEmail === "string" ? parsed.contactEmail.trim().slice(0, 120) : defaultSettings.contactEmail,
    banner: typeof parsed.banner === "string" ? parsed.banner.trim().slice(0, 240) : "",
    referralEnabled: parsed.referralEnabled === true,
    socials: typeof parsed.socials === "string" ? parsed.socials.trim().slice(0, 500) : "",
    termsNote: typeof parsed.termsNote === "string" ? parsed.termsNote.trim().slice(0, 2000) : "",
  };
}

export async function readSettings(): Promise<AdminSettings> {
  const admin = createServiceClient();
  if (admin) {
    const { data } = await admin.from("platform_settings").select("document").eq("id", 1).maybeSingle();
    if (data?.document && typeof data.document === "object") return normalize(data.document as Partial<AdminSettings>);
  }
  try {
    const parsed = JSON.parse(await readFile(await settingsFile(), "utf8")) as Partial<AdminSettings>;
    return normalize(parsed);
  } catch {
    return defaultSettings;
  }
}

export async function writeSettings(next: AdminSettings) {
  const admin = createServiceClient();
  if (admin) {
    const { error } = await admin.from("platform_settings").upsert({ id: 1, document: next });
    if (!error) return next;
  }
  const file = await settingsFile();
  await writeFile(file, JSON.stringify(next, null, 2));
  return next;
}
