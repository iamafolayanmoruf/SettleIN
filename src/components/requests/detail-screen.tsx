"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MemberStay } from "@/components/accommodation/member-stay";
import { DashboardGate } from "@/components/dashboard/gate";
import { RequestDetailSkeleton, RequestDetailView } from "@/components/requests/detail-view";
import type { RequestDetail } from "@/lib/requests/detail";
import type { RequestMessage } from "@/lib/requests/shared";

export function RequestDetailScreen({ id }: { id: string }) {
  return (
    <DashboardGate>
      {() => <RequestDetailLoader id={id} />}
    </DashboardGate>
  );
}

function RequestDetailLoader({ id }: { id: string }) {
  const [detail, setDetail] = useState<RequestDetail | null>(null);
  const [messages, setMessages] = useState<RequestMessage[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const response = await fetch(`/api/requests/${encodeURIComponent(id)}`);
    const body = (await response.json().catch(() => null)) as { detail?: RequestDetail; messages?: RequestMessage[]; message?: string } | null;
    if (!response.ok || !body?.detail) throw new Error(body?.message || "That request could not be found.");
    setDetail(body.detail);
    setMessages(body.messages ?? []);
  }, [id]);

  useEffect(() => {
    setLoading(true);
    const sessionId = new URLSearchParams(window.location.search).get("session_id");
    void (async () => {
      if (sessionId) {
        await fetch("/api/payments/reconcile-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        }).catch(() => undefined);
      }
      await load();
    })()
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setLoading(false));
  }, [load]);

  if (loading) return <RequestDetailSkeleton />;
  if (error || !detail) {
    return (
      <div className="rounded-[20px] border border-[#e6ecf3] bg-white p-8">
        <h1 className="text-2xl font-bold">Request unavailable</h1>
        <p className="mt-2 text-sm text-[#6d7f96]">{error || "That request could not be found."}</p>
        <Link href="/dashboard/bookings" className="mt-5 inline-flex text-sm font-semibold text-[#2463eb]">Back to my requests</Link>
      </div>
    );
  }

  if (detail.kind === "accommodation") {
    return (
      <Suspense fallback={<RequestDetailSkeleton />}>
        <MemberStay id={detail.id} />
      </Suspense>
    );
  }

  return (
    <RequestDetailView
      detail={detail}
      messages={messages}
      onComment={async (message) => {
        const response = await fetch("/api/requests", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: detail.id, message }),
        });
        const body = (await response.json().catch(() => null)) as { message?: string } | null;
        if (!response.ok) return body?.message || "The comment could not be sent.";
        await load().catch(() => undefined);
        return "";
      }}
      onChooseInstructor={detail.kind === "driving" ? async (instructorId) => {
        const response = await fetch("/api/driving-lessons/choose", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: detail.id, instructorId }),
        });
        const body = (await response.json().catch(() => null)) as { message?: string } | null;
        if (!response.ok) return body?.message || "That instructor could not be chosen.";
        await load().catch(() => undefined);
        return "";
      } : undefined}
    />
  );
}
