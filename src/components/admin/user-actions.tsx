"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AdminUser } from "@/lib/admin/snapshot";

export function UserActions({ user }: { user: AdminUser }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function run(action: "suspend" | "activate" | "reset-password" | "delete") {
    if (action === "delete") {
      const typed = window.prompt(`Type ${user.email} to delete this account.`);
      if (typed?.trim().toLowerCase() !== user.email.toLowerCase()) return;
    }
    setPending(true);
    setMessage("");
    const response = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, userId: user.id, email: user.email }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending(false);
    setMessage(body?.message || (response.ok ? "Saved." : "That action failed."));
    if (response.ok) router.refresh();
  }

  return (
    <div className="grid gap-1">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="text-xs font-semibold text-primary" disabled={pending} onClick={() => void run(user.status === "suspended" ? "activate" : "suspend")}>{user.status === "suspended" ? "Activate" : "Suspend"}</button>
        <button type="button" className="text-xs font-semibold text-primary" disabled={pending} onClick={() => void run("reset-password")}>Reset password</button>
        <button type="button" className="text-xs font-semibold text-danger" disabled={pending} onClick={() => void run("delete")}>Delete</button>
      </div>
      {message ? <p className="max-w-48 text-xs leading-5 text-muted">{message}</p> : null}
    </div>
  );
}
