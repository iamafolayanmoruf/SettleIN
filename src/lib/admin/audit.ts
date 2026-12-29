import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServiceClient } from "@/lib/supabase/server";

export type AuditEntry = {
  id: string;
  at: string;
  admin: string;
  role: string;
  action: string;
  target: string;
  ip: string;
  device: string;
  status: "ok" | "blocked";
};

async function auditFile() {
  const preferred = path.join(process.cwd(), "data");
  try {
    await mkdir(preferred, { recursive: true });
    return path.join(preferred, "admin-audit.json");
  } catch {
    const fallback = path.join(tmpdir(), "settlingin-admin");
    await mkdir(fallback, { recursive: true });
    return path.join(fallback, "admin-audit.json");
  }
}

export async function readAudit(): Promise<AuditEntry[]> {
  try {
    const parsed = JSON.parse(await readFile(await auditFile(), "utf8")) as Partial<AuditEntry>[];
    if (!Array.isArray(parsed)) return [];
    return parsed.map((entry) => ({
      id: entry.id || "",
      at: entry.at || "",
      admin: entry.admin || "",
      role: entry.role || "",
      action: entry.action || "",
      target: entry.target || "",
      ip: entry.ip || "",
      device: entry.device || "",
      status: entry.status === "blocked" ? "blocked" : "ok",
    }));
  } catch {
    return [];
  }
}

export async function writeAudit(entry: Omit<AuditEntry, "id" | "at" | "role" | "device"> & { role?: string; device?: string }) {
  const all = await readAudit();
  const next: AuditEntry = {
    id: `log-${Date.now().toString(36)}`,
    at: new Date().toISOString(),
    admin: entry.admin,
    role: entry.role || "",
    action: entry.action,
    target: entry.target,
    ip: entry.ip,
    device: entry.device || "",
    status: entry.status,
  };
  all.unshift(next);
  await writeFile(await auditFile(), JSON.stringify(all.slice(0, 500), null, 2));
  const records = createServiceClient();
  if (records) {
    await records.from("admin_audit").insert({
      admin_name: next.admin,
      admin_role: next.role,
      action: next.action,
      target: next.target,
      ip: next.ip,
      device: next.device,
      status: next.status,
    });
  }
  return next;
}

export function clientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "unknown";
}

export function clientDevice(request: Request) {
  return request.headers.get("user-agent")?.slice(0, 180) ?? "";
}
