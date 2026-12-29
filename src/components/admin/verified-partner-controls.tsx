"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { VerifiedPartnerBadge } from "@/components/partner/verified-badge";

export function VerifiedPartnerControls({ partnerId, verified, verifiedAt, verifiedBy, checksApproved }: { partnerId: string; verified: boolean; verifiedAt: string; verifiedBy: string; checksApproved: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const when = verifiedAt ? new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "long", year: "numeric" }).format(new Date(verifiedAt)) : "";

  async function update(next: boolean) {
    setPending(true);
    setMessage("");
    const response = await fetch("/api/admin/partner-verification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ partnerId, verified: next }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending(false);
    if (!response.ok) {
      setMessage(body?.message || "Verification could not be updated.");
      return;
    }
    setMessage(next ? "Verified Partner badge granted." : "Verified Partner badge removed.");
    router.refresh();
  }

  return (
    <section className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold">Verified Partner</h2>
        {verified ? <VerifiedPartnerBadge /> : <span className="rounded-full bg-card px-2 py-0.5 text-xs font-semibold text-muted">Unverified</span>}
      </div>
      <p className="mt-2 text-sm text-muted">{verified ? `Verified ${when || "date not recorded"}${verifiedBy ? ` by ${verifiedBy}` : ""}` : "This partner does not have the Verified Partner badge."}</p>
      {!checksApproved ? <p className="mt-2 text-sm">Approve the partner checks before granting the badge.</p> : null}
      {message ? <p className="mt-2 text-sm font-semibold">{message}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {verified ? (
          <button type="button" disabled={pending} className="min-h-10 rounded-full border border-border px-4 text-sm font-semibold disabled:opacity-60" onClick={() => void update(false)}>{pending ? "Saving…" : "Remove verification"}</button>
        ) : (
          <button type="button" disabled={pending || !checksApproved} className="min-h-10 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60" onClick={() => void update(true)}>{pending ? "Saving…" : "Verify driver"}</button>
        )}
      </div>
    </section>
  );
}
