"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { isPlatformAdminEmail } from "@/lib/admin/access";
import { permissionLabels, roleTitle, roles, type GranularPermission, type RoleDefinition } from "@/lib/admin/rbac";

const field = "min-h-10 rounded-2xl border border-border bg-background px-3 text-sm font-normal";

export function AdminRoleSelect({
  email,
  name,
  role,
  status,
}: {
  email: string;
  name: string;
  role: string;
  status: string;
}) {
  const router = useRouter();
  const owner = isPlatformAdminEmail(email);
  const saved = owner ? "super" : status === "active" ? role : "";
  const [value, setValue] = useState(saved);
  const [catalog, setCatalog] = useState<{ id: string; label: string }[]>([...roles]);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    setValue(saved);
  }, [saved]);

  useEffect(() => {
    void fetch("/api/admin/roles").then(async (response) => {
      if (!response.ok) return;
      const body = (await response.json()) as { roles?: { id: string; label: string }[] };
      if (body.roles?.length) setCatalog(body.roles);
    }).catch(() => undefined);
  }, []);

  async function onChange(next: string) {
    if (owner) return;
    const label = next ? roleTitle(next, catalog) : "a member";
    if (!window.confirm(next ? `Give ${name || email} the ${label} role? They sign in with their existing password.` : `Remove admin access from ${name || email}?`)) {
      setValue(saved);
      return;
    }
    setValue(next);
    setPending(true);
    setMessage("");
    const response = await fetch("/api/admin/desk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next
        ? { action: "staff", email, fullName: name, role: next, title: "", department: "", phone: "" }
        : { action: "staff-status", email, status: "deleted" }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending(false);
    setMessage(body?.message || (response.ok ? "Saved." : "That role could not be saved."));
    if (response.ok) router.refresh();
    else setValue(saved);
  }

  if (!email) return <span className="text-muted">No email</span>;
  if (owner) return <span className="font-semibold">Super Admin</span>;

  return (
    <span className="grid min-w-44 gap-1">
      <select aria-label={`Admin role for ${name || email}`} className={field} value={value} disabled={pending} onChange={(event) => void onChange(event.target.value)}>
        <option value="">Member</option>
        {catalog.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select>
      {message ? <span className="max-w-56 break-words text-xs leading-5 text-muted">{message}</span> : null}
    </span>
  );
}

export function RoleAccessCard({ email, name, role, status }: { email: string; name: string; role: string; status: string }) {
  const active = isPlatformAdminEmail(email) || status === "active";
  const current = isPlatformAdminEmail(email) ? "super" : active ? role : "";
  const [catalog, setCatalog] = useState<RoleDefinition[]>([]);

  useEffect(() => {
    void fetch("/api/admin/roles").then(async (response) => {
      if (!response.ok) return;
      const body = (await response.json()) as { roles?: RoleDefinition[] };
      setCatalog(body.roles ?? []);
    }).catch(() => undefined);
  }, []);

  const chosen = catalog.find((item) => item.id === current);
  const allowed = current === "super" ? [] : (chosen?.permissions ?? []);
  return (
    <section className="grid gap-3 rounded-2xl border border-border bg-surface p-4">
      <div>
        <h2 className="text-lg font-semibold">Make this user an admin</h2>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-muted">Choose a role and they can open only those parts of the admin dashboard. They sign in with the password they already have. Choose Member to remove admin access. Fine-tune individual permissions on Roles & Permissions.</p>
      </div>
      <AdminRoleSelect email={email} name={name} role={role} status={status} />
      {current === "super" ? <p className="text-sm leading-6 text-muted">Super Admin has unrestricted access.</p> : current ? <p className="break-words text-sm leading-6 text-muted">{roleTitle(current, catalog)} can use: {allowed.map((item) => permissionLabels[item as GranularPermission]).join(", ") || "the permissions saved on that role"}.</p> : <p className="text-sm text-muted">This account is not an admin.</p>}
    </section>
  );
}
