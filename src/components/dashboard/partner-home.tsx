"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { AccountProfile } from "@/lib/auth/types";
import { verificationProgress } from "@/components/dashboard/driver-verification";
import { currentAccount } from "@/lib/auth/client";
import { loadDriverDocuments } from "@/lib/auth/driver-files";
import { greeting, loadFlag, saveFlag, todayLabel } from "@/lib/dashboard/model";
import { VerifiedPartnerBadge } from "@/components/partner/verified-badge";
import { VerificationBanner } from "@/components/partner/verification-banner";
import { loadPartnerApplication } from "@/lib/partner/client";
import { loadVerificationState } from "@/lib/partner/status";
import { DriverBalances } from "./driver-balances";
import { DriverJobs, isRidePartner } from "./driver-jobs";
import { AppCard, EmptyMark } from "./individual-home";

function roleLabel(role: string) {
  if (role === "airport_driver" || role === "Drivers" || role === "Driver") return "Airport Pickup Driver";
  if (role === "driving_instructor") return "Driving Instructor";
  return role || "Partner";
}

function PartnerStatus({ userId, reviewedAt, role, verified }: { userId: string; reviewedAt: string; role: string; verified: boolean }) {
  const when = reviewedAt ? new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "long", year: "numeric" }).format(new Date(reviewedAt)) : "";
  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-[1.5rem] border border-border bg-surface px-5 py-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-950">Checks approved</span>
          {verified ? <VerifiedPartnerBadge /> : null}
          <p className="text-sm font-semibold">{roleLabel(role)}</p>
        </div>
        <p className="mt-2 text-sm text-muted">Partner ID {userId.slice(0, 8).toUpperCase()}{when ? ` · Approved ${when}` : ""}</p>
      </div>
      <Link href="/dashboard/requests" className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">View ride requests</Link>
    </section>
  );
}

export function PartnerHome({ account }: { account: AccountProfile }) {
  const [online, setOnline] = useState(false);
  const [progress, setProgress] = useState(verificationProgress(account, {}));
  const [needsFile, setNeedsFile] = useState(false);
  const [status, setStatus] = useState(account.verificationStatus);
  const [approvedOn, setApprovedOn] = useState("");

  useEffect(() => {
    setOnline(loadFlag(account.email, "online"));
    void fetch("/api/partner/availability").then(async (response) => {
      const body = (await response.json().catch(() => null)) as { online?: boolean } | null;
      if (response.ok && typeof body?.online === "boolean") setOnline(body.online);
    });
    void Promise.all([currentAccount(), loadDriverDocuments(account.id), loadVerificationState(), loadPartnerApplication(account)]).then(([profile, rows, live, application]) => {
      const docs: Record<string, { fileName: string; previewUrl: string }> = {};
      for (const row of rows) docs[row.kind] = { fileName: row.fileName, previewUrl: row.previewUrl };
      setNeedsFile(rows.some((row) => row.status === "Requested" || row.status === "Rejected"));
      setStatus(live.status);
      setApprovedOn(application.reviewedAt);
      setProgress(verificationProgress(profile ?? account, docs));
    });
  }, [account]);

  function toggleOnline() {
    const next = !online;
    setOnline(next);
    saveFlag(account.email, "online", next);
    void fetch("/api/partner/availability", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ online: next }),
    });
  }

  return (
    <div className="grid gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-primary">{greeting()}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-4xl font-semibold tracking-[-0.045em] md:text-5xl">Welcome back, {account.firstName || "there"}</h1>
            {account.partnerVerified ? <VerifiedPartnerBadge /> : null}
          </div>
          <p className="mt-2 text-muted">
            {account.partnerRole || "Partner"} · {todayLabel()}
          </p>
        </div>
        <button type="button" aria-pressed={online} disabled={status !== "approved"} onClick={toggleOnline} className={`inline-flex min-h-12 items-center gap-3 rounded-full px-4 text-sm font-semibold ${online ? "bg-accent text-accent-foreground" : "bg-card"} disabled:opacity-60`}>
          <span className={`h-3 w-3 rounded-full ${online ? "bg-white" : "bg-muted"}`} />
          {status === "approved" ? (online ? "Online" : "Offline") : "Requests locked"}
        </button>
      </header>
      {status === "approved" ? <PartnerStatus userId={account.id} reviewedAt={approvedOn} role={account.partnerRole} verified={account.partnerVerified === true} /> : <VerificationBanner initialStatus={account.verificationStatus} />}

      <section>
        <h2 className="text-xl font-semibold">Earnings</h2>
        <div className="mt-4">
          <DriverBalances variant="cards" />
        </div>
      </section>

      <section className="rounded-[1.75rem] border border-border bg-surface p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Ride requests</h2>
          <Link href="/dashboard/requests" className="text-sm font-semibold text-primary">
            View all
          </Link>
        </div>
        {isRidePartner({ ...account, verificationStatus: status }) ? (
          <div className="mt-6">
            <DriverJobs embedded />
          </div>
        ) : (
          <div className="mt-6 rounded-[1.35rem] bg-card px-5 py-8 text-center">
            <EmptyMark />
            <p className="mt-3 font-semibold">{status !== "approved" ? "Requests locked" : "No ride requests for this partner type"}</p>
            <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-muted">{status !== "approved" ? "Customer requests stay off until verification is complete." : "Airport pickups and driving requests are offered to driver partners."}</p>
          </div>
        )}
      </section>

      <section className="rounded-[1.75rem] border border-border bg-surface p-6">
        <h2 className="text-xl font-semibold">Upcoming jobs</h2>
        <p className="mt-4 text-sm leading-6 text-muted">Nothing is booked yet. Accepted jobs will show on a timeline with the time and the address.</p>
        <Link href="/dashboard/calendar" className="mt-3 inline-flex text-sm font-semibold text-primary">
          Open calendar
        </Link>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-[1.75rem] border border-border bg-surface p-6">
          <h2 className="text-xl font-semibold">Reviews</h2>
          <p className="mt-4 text-4xl font-semibold tracking-tight">—</p>
          <p className="mt-2 text-sm text-muted">No reviews yet. Ratings appear after a completed job.</p>
          <Link href="/dashboard/reviews" className="mt-4 inline-flex text-sm font-semibold text-primary">
            Review history
          </Link>
        </div>
        <div className="rounded-[1.75rem] border border-border bg-surface p-6">
          <h2 className="text-xl font-semibold">Verification</h2>
          {status === "approved" || status === "more_info" || status === "expired" || status === "pending" ? (
            <>
              <p className="mt-4 text-2xl font-semibold tracking-tight">{status === "approved" ? "Verification Complete" : status === "more_info" ? "Additional Information Required" : status === "expired" ? "Verification Expired" : "Under Review"}</p>
              <p className="mt-3 text-sm text-muted">{status === "approved" && !needsFile ? "Your verification is complete." : "Open verification to see what SettlingIN still needs."}</p>
              <Link href={status === "approved" && !needsFile ? "/dashboard" : "/dashboard/verification"} className="mt-4 inline-flex text-sm font-semibold text-primary">{status === "approved" && !needsFile ? "Open dashboard" : "Open verification"}</Link>
            </>
          ) : (
            <>
              <p className="mt-4 text-4xl font-semibold tracking-tight">{progress}%</p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-card">
                <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
              </div>
              <p className="mt-3 text-sm text-muted">Licence, DBS, vehicle picture, National Insurance, and the areas you cover.</p>
              <Link href="/dashboard/verification" className="mt-4 inline-flex text-sm font-semibold text-primary">Continue verification</Link>
            </>
          )}
        </div>
      </section>

      <section className="rounded-[1.75rem] border border-border bg-surface p-6">
        <h2 className="text-xl font-semibold">Payouts</h2>
        <p className="mt-2 text-3xl font-semibold">£0.00</p>
        <p className="mt-2 text-sm text-muted">Fares stay pending until SettlingIN pays them. You receive an email when a payment is sent.</p>
        <Link href="/dashboard/payouts" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-card px-5 text-sm font-semibold">
          Bank details and payouts
        </Link>
      </section>

      <section className="rounded-[1.75rem] bg-card p-6">
        <h2 className="text-xl font-semibold">Notifications</h2>
        <ul className="mt-4 grid gap-2 text-sm leading-6 text-muted">
          <li>Ride requests reach every driver at the same time. The first acceptance takes the ride.</li>
          <li>Payment received will show after a completed job.</li>
          <li>Verification updates and reviews will collect here.</li>
        </ul>
      </section>

      <AppCard audience="Partners use the app for instant booking alerts, navigation, and live updates." />
    </div>
  );
}
