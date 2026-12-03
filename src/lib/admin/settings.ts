import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

export type AdminSettings = {
  platformName: string;
  maintenance: boolean;
  commissionPercent: number;
  partnerApprovalRequired: boolean;
  aiEnabled: boolean;
};

export const defaultSettings: AdminSettings = {
  platformName: "SettlingIN",
  maintenance: false,
  commissionPercent: 10,
  partnerApprovalRequired: true,
  aiEnabled: true,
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

export async function readSettings(): Promise<AdminSettings> {
  try {
    const parsed = JSON.parse(await readFile(await settingsFile(), "utf8")) as Partial<AdminSettings>;
    return {
      platformName: typeof parsed.platformName === "string" && parsed.platformName.trim() ? parsed.platformName.trim().slice(0, 60) : defaultSettings.platformName,
      maintenance: parsed.maintenance === true,
      commissionPercent: Number.isFinite(parsed.commissionPercent) ? Math.min(50, Math.max(0, Number(parsed.commissionPercent))) : defaultSettings.commissionPercent,
      partnerApprovalRequired: parsed.partnerApprovalRequired !== false,
      aiEnabled: parsed.aiEnabled !== false,
    };
  } catch {
    return defaultSettings;
  }
}

export async function writeSettings(next: AdminSettings) {
  const file = await settingsFile();
  await writeFile(file, JSON.stringify(next, null, 2));
  return next;
}
