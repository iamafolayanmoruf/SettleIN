"use client";

import { useState } from "react";
import type { AccountDossier } from "@/lib/admin/accounts";

export function AccountActions({ account }: { account: AccountDossier }) {
  const partner = account.summary.accountType === "partner";
  const [email, setEmail] = useState(account.summary.email);
  const [pending, setPending] = useState("");
  const [confirm, setConfirm] = useState<{ action: string; label: string; detail: string } | null>(null);
  const [message, setMessage] = useState("");
  const [link, setLink] = useState("");

  async function run(action: string, extra: Record<string, unknown> = {}) {
    setPending(action);
    setMessage("");
    if (action === "verify-partner" || action === "remove-partner-badge") {
      const response = await fetch("/api/admin/partner-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ partnerId: account.summary.id, verified: action === "verify-partner" }),
      });
      const body = (await response.json().catch(() => null)) as { message?: string } | null;
      setPending("");
      setConfirm(null);
      setMessage(response.ok ? (action === "verify-partner" ? "Verified Partner badge granted." : "Verified Partner badge removed.") : body?.message || "The badge could not be updated.");
      if (response.ok) window.location.reload();
      return;
    }
    const response = await fetch("/api/admin/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, userId: account.summary.id, email: account.summary.email, ...extra }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string; link?: string } | null;
    setPending("");
    setConfirm(null);
    setMessage(body?.message || (response.ok ? "Saved." : "That action could not be completed."));
    if (body?.link) setLink(body.link);
    if (response.ok && action !== "impersonate") window.location.reload();
  }

  const actions = partner
    ? [
      ["ban", "Ban Partner", "Ban this partner and block sign-in?"],
      ["suspend", "Suspend Partner", "Suspend this partner and block sign-in?"],
      ["activate", "Restore Partner", "Restore this partner account?"],
      ["verify-partner", "Give Verified Partner Badge", "Give this partner the Verified Partner badge?"],
      ["remove-partner-badge", "Remove Verified Partner Badge", "Remove the Verified Partner badge?"],
      ["verify-email", "Verify Email", "Mark this email as verified?"],
      ["verify-phone", "Verify Phone Number", "Mark this phone number as verified?"],
      ["reset-password", "Reset Password", "Send a password reset email?"],
      ["end-sessions", "End Active Sessions", "End this partner's active sessions?"],
      ["impersonate", "Open as Partner", "Create a one-time sign-in link for this partner?"],
    ]
    : [
      ["ban", "Ban User", "Ban this user and block sign-in?"],
      ["suspend", "Suspend User", "Suspend this user and block sign-in?"],
      ["activate", "Restore User", "Restore this user account?"],
      ["verify-member", "Give Verification Badge", "Give this user a verification badge?"],
      ["remove-member-badge", "Remove Verification Badge", "Remove this user's verification badge?"],
      ["verify-email", "Verify Email", "Mark this email as verified?"],
      ["verify-phone", "Verify Phone Number", "Mark this phone number as verified?"],
      ["reset-password", "Reset Password", "Send a password reset email?"],
      ["end-sessions", "End Active Sessions", "End this user's active sessions?"],
      ["impersonate", "Open as User", "Create a one-time sign-in link for this user?"],
    ];

  return (
    <div className="grid gap-4">
      {message ? <p className="text-sm font-semibold">{message}</p> : null}
      <div className="grid gap-3 min-[768px]:grid-cols-2 min-[1200px]:grid-cols-3">
        {actions.map(([action, label, detail]) => (
          <button key={action} type="button" disabled={Boolean(pending)} onClick={() => setConfirm({ action, label, detail })} className="min-h-12 rounded-2xl border border-border bg-surface px-4 text-left text-sm font-semibold shadow-sm">
            {label}
          </button>
        ))}
      </div>
      <section className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
        <h2 className="text-sm font-semibold">Change Email Address</h2>
        <div className="mt-3 flex flex-col gap-2 min-[768px]:flex-row">
          <input value={email} onChange={(event) => setEmail(event.target.value)} className="min-h-11 flex-1 rounded-2xl border border-border bg-background px-3 text-sm" />
          <button type="button" className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => setConfirm({ action: "email", label: "Change Email Address", detail: `Change the email address to ${email}?` })}>Change Email Address</button>
        </div>
      </section>
      {link ? <p className="break-all text-xs leading-5 text-muted">Open this in a private window: {link}</p> : null}
      {confirm ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 px-5">
          <div role="dialog" aria-modal="true" className="grid w-full max-w-md gap-4 rounded-2xl bg-surface p-6 shadow-lg">
            <h2 className="text-lg font-semibold">{confirm.label}</h2>
            <p className="text-sm leading-6 text-muted">{confirm.detail}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={Boolean(pending)} className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => void run(confirm.action, confirm.action === "email" ? { fields: { email } } : {})}>{pending ? "Working…" : "Confirm"}</button>
              <button type="button" className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => setConfirm(null)}>Cancel</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
