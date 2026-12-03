import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

export type AuditEntry = {
  id: string;
  at: string;
  admin: string;
  action: string;
  target: string;
  ip: string;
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
    const parsed = JSON.parse(await readFile(await auditFile(), "utf8")) as AuditEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function writeAudit(entry: Omit<AuditEntry, "id" | "at">) {
  const all = await readAudit();
  const next: AuditEntry = { ...entry, id: `log-${Date.now().toString(36)}`, at: new Date().toISOString() };
  all.unshift(next);
  await writeFile(await auditFile(), JSON.stringify(all.slice(0, 500), null, 2));
  return next;
}

export function clientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "unknown";
}
