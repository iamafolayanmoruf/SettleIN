"use client";

import { useEffect, useMemo, useState } from "react";
import { permissionGroups, permissionLabels, type GranularPermission, type RoleDefinition } from "@/lib/admin/rbac";

const field = "min-h-11 w-full rounded-2xl border border-border bg-background px-3 text-sm font-normal";

type StaffRow = {
  email: string;
  fullName: string;
  role: string;
  title: string;
  department: string;
  phone: string;
  status: string;
  permissions: GranularPermission[] | null;
};

type RoleRow = RoleDefinition & { assigned: number };

export function RolesDesk() {
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<RoleRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [adminEmail, setAdminEmail] = useState("");

  async function reload() {
    const response = await fetch("/api/admin/roles");
    const body = (await response.json().catch(() => null)) as { roles?: RoleRow[]; staff?: StaffRow[]; message?: string } | null;
    if (!response.ok) {
      setMessage(body?.message || "Roles could not be loaded.");
      return;
    }
    setRoles(body?.roles ?? []);
    setStaff(body?.staff ?? []);
  }

  useEffect(() => {
    void reload();
  }, []);

  async function run(payload: Record<string, unknown>) {
    setMessage("");
    const response = await fetch("/api/admin/roles", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setMessage(body?.message || (response.ok ? "Saved." : "That change could not be saved."));
    if (response.ok) {
      setCreating(false);
      setEditing(null);
      await reload();
    }
  }

  const selectedAdmin = staff.find((item) => item.email === adminEmail) ?? null;

  return (
    <div className="grid gap-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Roles & Permissions</h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-muted">Only the Super Admin can create roles, change permissions, and manage administrators.</p>
      </header>
      {message ? <p className="text-sm font-semibold">{message}</p> : null}

      <section className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Roles</h2>
          <button type="button" className="min-h-10 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => { setCreating(true); setEditing(null); }}>Create role</button>
        </div>
        <ul className="grid gap-3 md:grid-cols-2">
          {roles.map((role) => (
            <li key={role.id} className="rounded-3xl border border-border bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="break-words font-semibold">{role.label}</p>
                  <p className="mt-1 break-words text-sm leading-6 text-muted">{role.description || "No description yet."}</p>
                </div>
                <span className="rounded-full bg-card px-2 py-1 text-xs font-semibold">{role.assigned} assigned</span>
              </div>
              <p className="mt-3 text-xs font-semibold text-muted">{role.id === "super" ? "Unrestricted access" : `${role.permissions.length} permissions`}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {role.id === "super" ? null : <button type="button" className="min-h-9 rounded-full border border-border px-3 text-xs font-semibold" onClick={() => { setEditing(role); setCreating(false); }}>Edit</button>}
                <button type="button" className="min-h-9 rounded-full border border-border px-3 text-xs font-semibold" onClick={() => void run({ action: "duplicate-role", id: role.id })}>Duplicate</button>
                {role.builtIn ? null : <button type="button" className="min-h-9 rounded-full border border-border px-3 text-xs font-semibold" onClick={() => void run({ action: "delete-role", id: role.id })}>Delete</button>}
              </div>
            </li>
          ))}
        </ul>
      </section>

      {creating || editing ? <RoleEditor role={editing} onCancel={() => { setCreating(false); setEditing(null); }} onSave={(payload) => void run({ action: "save-role", ...payload })} /> : null}

      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">Administrators</h2>
        <AdminEditor roles={roles} staff={selectedAdmin} onSave={(payload) => void run({ action: "save-admin", ...payload })} />
        <ul className="grid gap-3">
          {staff.length === 0 ? <li className="text-sm text-muted">No administrators have been added yet.</li> : staff.map((item) => (
            <li key={item.email} className="rounded-3xl border border-border bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-words font-semibold">{item.fullName || item.email}</p>
                  <p className="break-words text-sm text-muted">{item.email}</p>
                  <p className="mt-1 text-sm">{roles.find((role) => role.id === item.role)?.label || item.role} · {item.status}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="min-h-9 rounded-full border border-border px-3 text-xs font-semibold" onClick={() => setAdminEmail(item.email)}>Edit permissions</button>
                  <button type="button" className="min-h-9 rounded-full border border-border px-3 text-xs font-semibold" onClick={() => void run({ action: "admin-status", email: item.email, status: item.status === "active" ? "suspended" : "active" })}>{item.status === "active" ? "Suspend" : "Reactivate"}</button>
                  <button type="button" className="min-h-9 rounded-full border border-border px-3 text-xs font-semibold" onClick={() => void run({ action: "reset-admin", email: item.email })}>Reset password</button>
                  <button type="button" className="min-h-9 rounded-full border border-border px-3 text-xs font-semibold" onClick={() => void run({ action: "end-sessions", email: item.email })}>End sessions</button>
                  <button type="button" className="min-h-9 rounded-full border border-border px-3 text-xs font-semibold" onClick={() => void run({ action: "admin-status", email: item.email, status: "deleted" })}>Remove</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function RoleEditor({ role, onCancel, onSave }: { role: RoleRow | null; onCancel: () => void; onSave: (payload: Record<string, unknown>) => void }) {
  const [label, setLabel] = useState(role?.label ?? "");
  const [description, setDescription] = useState(role?.description ?? "");
  const [permissions, setPermissions] = useState<GranularPermission[]>(role?.permissions ?? []);
  return (
    <form className="grid gap-4 rounded-3xl border border-border bg-surface p-5" onSubmit={(event) => { event.preventDefault(); onSave({ id: role?.id, label, description, permissions }); }}>
      <h2 className="text-lg font-semibold">{role ? `Edit ${role.label}` : "Create a custom role"}</h2>
      <label className="grid gap-1 text-sm font-semibold">Role name<input className={field} value={label} onChange={(event) => setLabel(event.target.value)} required /></label>
      <label className="grid gap-1 text-sm font-semibold">Description<input className={field} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
      <PermissionToggles value={permissions} onChange={setPermissions} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="min-h-10 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Save role</button>
        <button type="button" className="min-h-10 rounded-full border border-border px-4 text-sm font-semibold" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function AdminEditor({ roles, staff, onSave }: { roles: RoleRow[]; staff: StaffRow | null; onSave: (payload: Record<string, unknown>) => void }) {
  const [email, setEmail] = useState(staff?.email ?? "");
  const [fullName, setFullName] = useState(staff?.fullName ?? "");
  const [role, setRole] = useState(staff?.role || "support");
  const chosen = roles.find((item) => item.id === role);
  const initial = useMemo(() => staff?.permissions ?? chosen?.permissions ?? [], [chosen?.permissions, staff?.permissions]);
  const [permissions, setPermissions] = useState<GranularPermission[]>(initial);

  useEffect(() => {
    setEmail(staff?.email ?? "");
    setFullName(staff?.fullName ?? "");
    setRole(staff?.role || "support");
    setPermissions(staff?.permissions ?? roles.find((item) => item.id === (staff?.role || "support"))?.permissions ?? []);
  }, [roles, staff]);

  return (
    <form className="grid gap-4 rounded-3xl border border-border bg-surface p-5" onSubmit={(event) => { event.preventDefault(); onSave({ email, fullName, role, permissions }); }}>
      <h3 className="font-semibold">{staff ? `Edit ${staff.fullName || staff.email}` : "Add an administrator"}</h3>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold">Email<input className={field} type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label className="grid gap-1 text-sm font-semibold">Name<input className={field} value={fullName} onChange={(event) => setFullName(event.target.value)} /></label>
        <label className="grid gap-1 text-sm font-semibold">Role
          <select className={field} value={role} onChange={(event) => {
            const next = event.target.value;
            setRole(next);
            setPermissions(roles.find((item) => item.id === next)?.permissions ?? []);
          }}>
            {roles.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
      </div>
      {role === "super" ? <p className="text-sm leading-6 text-muted">Super Admin keeps unrestricted access.</p> : <PermissionToggles value={permissions} onChange={setPermissions} />}
      <button type="submit" className="min-h-10 w-fit rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Save administrator</button>
    </form>
  );
}

function PermissionToggles({ value, onChange }: { value: GranularPermission[]; onChange: (value: GranularPermission[]) => void }) {
  return (
    <div className="grid gap-4">
      {permissionGroups.map((group) => (
        <fieldset key={group.title} className="grid gap-2 rounded-2xl border border-border p-3">
          <legend className="px-1 text-sm font-semibold">{group.title}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {group.items.map((item) => {
              const checked = value.includes(item);
              return (
                <label key={item} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={checked} onChange={() => onChange(checked ? value.filter((entry) => entry !== item) : [...value, item])} />
                  <span className="break-words">{permissionLabels[item]}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
