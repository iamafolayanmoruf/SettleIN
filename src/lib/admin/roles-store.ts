import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { builtInRoles, cleanPermissions, type RoleDefinition } from "@/lib/admin/rbac";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";

type RoleFile = { roles: RoleDefinition[] };

async function roleFile() {
  const preferred = path.join(process.cwd(), "data");
  try {
    await mkdir(preferred, { recursive: true });
    return path.join(preferred, "admin-roles.json");
  } catch {
    const fallback = path.join(tmpdir(), "settlingin-admin");
    await mkdir(fallback, { recursive: true });
    return path.join(fallback, "admin-roles.json");
  }
}

async function readLocalRoles(): Promise<RoleDefinition[]> {
  try {
    const parsed = JSON.parse(await readFile(await roleFile(), "utf8")) as RoleFile;
    return Array.isArray(parsed.roles) ? parsed.roles : [];
  } catch {
    return [];
  }
}

async function writeLocalRoles(roles: RoleDefinition[]) {
  await writeFile(await roleFile(), JSON.stringify({ roles }, null, 2));
}

function fromRow(row: { id: string; label: string; description?: string; built_in?: boolean; permissions?: string[] | null }): RoleDefinition {
  const builtIn = builtInRoles.find((item) => item.id === row.id);
  return {
    id: row.id,
    label: row.label || builtIn?.label || row.id,
    description: row.description || builtIn?.description || "",
    builtIn: row.built_in === true || Boolean(builtIn),
    permissions: row.id === "super" ? [...(builtIn?.permissions ?? [])] : cleanPermissions(row.permissions ?? builtIn?.permissions ?? []),
  };
}

function mergeRoles(saved: RoleDefinition[]) {
  const byId = new Map(builtInRoles.map((item) => [item.id, { ...item, permissions: [...item.permissions] }]));
  for (const role of saved) {
    if (role.id === "super") {
      byId.set("super", { ...builtInRoles[0], permissions: [...builtInRoles[0].permissions] });
      continue;
    }
    const current = byId.get(role.id);
    byId.set(role.id, {
      id: role.id,
      label: role.label || current?.label || role.id,
      description: role.description || current?.description || "",
      builtIn: current?.builtIn === true || role.builtIn,
      permissions: cleanPermissions(role.permissions),
    });
  }
  return [...byId.values()];
}

async function db() {
  return createServiceClient() ?? (await createSupabaseServer());
}

export async function listRoles(): Promise<RoleDefinition[]> {
  const local = await readLocalRoles();
  const client = await db();
  if (client) {
    const { data, error } = await client.from("admin_roles").select("id, label, description, built_in, permissions").order("label");
    if (!error && data && data.length > 0) return mergeRoles([...local, ...data.map(fromRow)]);
  }
  return mergeRoles(local);
}

export async function roleById(id: string) {
  return (await listRoles()).find((item) => item.id === id) ?? null;
}

export async function saveRole(input: { id?: string; label: string; description?: string; permissions: unknown }) {
  const label = input.label.trim().slice(0, 80);
  if (!label) return { error: "Enter a role name." };
  const permissions = cleanPermissions(input.permissions);
  const existing = input.id ? await roleById(input.id) : null;
  if (input.id === "super") return { error: "The Super Admin role cannot be restricted." };
  const id = existing?.id || slug(label);
  if (!id) return { error: "Enter a role name." };
  if (!existing && (await roleById(id))) return { error: "That role name is already in use." };
  const next: RoleDefinition = {
    id,
    label,
    description: (input.description ?? existing?.description ?? "").trim().slice(0, 240),
    builtIn: existing?.builtIn === true,
    permissions,
  };
  const client = await db();
  if (client) {
    await client.from("admin_roles").upsert({
      id: next.id,
      label: next.label,
      description: next.description,
      built_in: next.builtIn,
      permissions: next.permissions,
      updated_at: new Date().toISOString(),
    });
  }
  const local = (await readLocalRoles()).filter((item) => item.id !== next.id);
  local.push(next);
  await writeLocalRoles(local);
  return { role: next };
}

export async function duplicateRole(id: string) {
  const source = await roleById(id);
  if (!source) return { error: "That role could not be found." };
  if (source.id === "super") return { error: "The Super Admin role cannot be copied into a restricted role from this action. Create a custom role instead." };
  return saveRole({
    label: `${source.label} copy`,
    description: source.description,
    permissions: source.permissions,
  });
}

export async function deleteRole(id: string) {
  const role = await roleById(id);
  if (!role) return "That role could not be found.";
  if (role.builtIn || role.id === "super") return "Built-in roles cannot be deleted.";
  const client = await db();
  if (client) {
    const assigned = await client.from("admin_staff").select("email").eq("role", id).limit(1);
    if ((assigned.data ?? []).length > 0) return "Move administrators off this role before deleting it.";
    await client.from("admin_roles").delete().eq("id", id).eq("built_in", false);
  }
  const local = (await readLocalRoles()).filter((item) => item.id !== id);
  await writeLocalRoles(local);
  return "";
}

function slug(label: string) {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
}
