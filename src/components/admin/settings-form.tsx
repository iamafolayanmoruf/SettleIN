"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AdminSettings } from "@/lib/admin/settings";

export function SettingsForm({ settings }: { settings: AdminSettings }) {
  const router = useRouter();
  const [draft, setDraft] = useState(settings);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    const response = await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending(false);
    setMessage(body?.message || (response.ok ? "Settings saved." : "Settings could not be saved."));
    if (response.ok) router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="grid max-w-xl gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Settings</h1>
      <p className="text-sm leading-6 text-muted">API keys stay in the server environment. They are not shown or edited here.</p>
      <label className="grid gap-1 text-sm font-semibold">Platform name
        <input value={draft.platformName} onChange={(event) => setDraft({ ...draft, platformName: event.target.value })} className="min-h-11 rounded-2xl border border-border bg-surface px-3 font-normal" />
      </label>
      <label className="grid gap-1 text-sm font-semibold">Commission percent
        <input type="number" min={0} max={50} value={draft.commissionPercent} onChange={(event) => setDraft({ ...draft, commissionPercent: Number(event.target.value) })} className="min-h-11 rounded-2xl border border-border bg-surface px-3 font-normal" />
      </label>
      <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={draft.maintenance} onChange={(event) => setDraft({ ...draft, maintenance: event.target.checked })} />Maintenance mode</label>
      <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={draft.partnerApprovalRequired} onChange={(event) => setDraft({ ...draft, partnerApprovalRequired: event.target.checked })} />Partner approval required</label>
      <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={draft.aiEnabled} onChange={(event) => setDraft({ ...draft, aiEnabled: event.target.checked })} />SettlingAI enabled</label>
      <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={draft.referralEnabled} onChange={(event) => setDraft({ ...draft, referralEnabled: event.target.checked })} />Referral programme on</label>
      <label className="grid gap-1 text-sm font-semibold">Contact email
        <input value={draft.contactEmail} onChange={(event) => setDraft({ ...draft, contactEmail: event.target.value })} className="min-h-11 rounded-2xl border border-border bg-surface px-3 font-normal" />
      </label>
      <label className="grid gap-1 text-sm font-semibold">Homepage banner
        <input value={draft.banner} onChange={(event) => setDraft({ ...draft, banner: event.target.value })} className="min-h-11 rounded-2xl border border-border bg-surface px-3 font-normal" />
      </label>
      <label className="grid gap-1 text-sm font-semibold">Social links, one per line
        <textarea value={draft.socials} onChange={(event) => setDraft({ ...draft, socials: event.target.value })} className="min-h-20 rounded-2xl border border-border bg-surface px-3 py-2 font-normal" />
      </label>
      <label className="grid gap-1 text-sm font-semibold">Terms, privacy, and cookie note
        <textarea value={draft.termsNote} onChange={(event) => setDraft({ ...draft, termsNote: event.target.value })} className="min-h-24 rounded-2xl border border-border bg-surface px-3 py-2 font-normal" />
      </label>
      {message ? <p className="text-sm text-muted">{message}</p> : null}
      <button type="submit" disabled={pending} className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">{pending ? "Saving" : "Save settings"}</button>
    </form>
  );
}
