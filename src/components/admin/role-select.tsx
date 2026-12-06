"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { isPlatformAdminEmail } from "@/lib/admin/access";
import { grantsFor, permissionLabels, roles, type Permission } from "@/lib/admin/rbac";

const field = "min-h-10 rounded-2xl border border-border bg-background px-3 text-sm font-normal";

export function roleTitle(role: string) {
  return roles.find((item) => item.id === role)?.label ?? role;
}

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
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    setValue(saved);
  }, [saved]);

  async function onChange(next: string) {
    if (owner) return;
    const label = next ? roleTitle(next) : "a member";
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
        {roles.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select>
      {message ? <span className="max-w-56 text-xs leading-5 text-muted">{message}</span> : null}
    </span>
  );
}

export function RoleAccessCard({ email, name, role, status }: { email: string; name: string; role: string; status: string }) {
  const active = isPlatformAdminEmail(email) || status === "active";
  const current = isPlatformAdminEmail(email) ? "super" : active ? role : "";
  const allowed = current ? grantsFor(current) : [];
  return (
    <section className="grid gap-3 rounded-2xl border border-border bg-surface p-4">
      <div>
        <h2 className="text-lg font-semibold">Make this user an admin</h2>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-muted">Choose a role and they can open only those parts of the admin dashboard. They sign in with the password they already have. Choose Member to remove admin access.</p>
      </div>
      <AdminRoleSelect email={email} name={name} role={role} status={status} />
      {current ? <p className="text-sm leading-6 text-muted">{roleTitle(current)} can open: {allowed.map((item) => permissionLabels[item as Permission]).join(", ")}.</p> : <p className="text-sm text-muted">This account is not an admin.</p>}
    </section>
  );
}
