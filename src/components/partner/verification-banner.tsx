"use client";

import { BadgeCheck, CircleAlert, Clock3, FilePen, LoaderCircle, ShieldAlert, TimerOff } from "lucide-react";
import { useEffect, useState } from "react";
import { loadVerificationState, verificationCopyFor, type VerificationState } from "@/lib/partner/status";

const icons = {
  draft: FilePen,
  not_submitted: FilePen,
  in_progress: LoaderCircle,
  pending: Clock3,
  more_info: CircleAlert,
  expired: TimerOff,
  rejected: ShieldAlert,
  approved: BadgeCheck,
};

export function VerificationBanner({ initialStatus = "" }: { initialStatus?: string }) {
  const [state, setState] = useState<VerificationState | null>(null);

  useEffect(() => {
    void loadVerificationState().then(setState);
  }, []);

  const status = state?.status || initialStatus || "draft";
  const copy = verificationCopyFor(status);
  const Icon = icons[status as keyof typeof icons] ?? FilePen;
  const deadline = state?.deadline || "";
  const showClock = status === "more_info" && deadline;

  return (
    <section className={`rounded-[1.75rem] px-5 py-5 ${copy.tone}`}>
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div>
          <h2 className="text-lg font-semibold">{copy.label}</h2>
          <p className="mt-1 text-sm leading-6">{copy.description}</p>
          {state?.reviewNote && status !== "approved" ? <p className="mt-3 text-sm leading-6">{state.reviewNote}</p> : null}
          {state && state.outstanding.length > 0 ? <p className="mt-3 text-sm font-semibold">Needed: {state.outstanding.join(", ")}</p> : null}
          {showClock ? <Countdown deadline={deadline} /> : null}
          {status === "expired" ? <p className="mt-3 text-sm font-semibold">Your account is temporarily restricted because verification was not completed in 5 days. Upload the outstanding documents to restart the review.</p> : null}
          {status === "approved" ? <p className="mt-3 text-sm font-semibold">Congratulations! Your verification has been successfully completed. You can use the partner dashboard and receive customer requests.</p> : null}
        </div>
      </div>
    </section>
  );
}

function Countdown({ deadline }: { deadline: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, []);
  const left = new Date(deadline).getTime() - now;
  if (Number.isNaN(left) || left <= 0) return <p className="mt-3 text-sm font-semibold">The 5 days have ended.</p>;
  const days = Math.floor(left / 86400000);
  const hours = Math.floor((left % 86400000) / 3600000);
  const minutes = Math.floor((left % 3600000) / 60000);
  return <p className="mt-3 text-sm font-semibold">{days} days, {hours} hours, {minutes} minutes remaining</p>;
}

export function useVerificationAttention() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    void loadVerificationState().then((state) => {
      const open = state.outstanding.length;
      setCount(state.status === "more_info" || state.status === "expired" ? Math.max(open, 1) : open);
    });
  }, []);
  return count;
}
