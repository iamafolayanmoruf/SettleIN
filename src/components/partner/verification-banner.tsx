"use client";

import { BadgeCheck, CircleAlert, Clock3, FilePen, LoaderCircle, ShieldAlert, TimerOff } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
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
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<VerificationState | null>(null);

  useEffect(() => {
    void loadVerificationState().then(setState);
  }, []);

  async function expire() {
    const next = await loadVerificationState(true);
    setState(next);
    if (next.status === "expired" && pathname.startsWith("/dashboard") && pathname !== "/dashboard/verification") {
      router.replace("/dashboard/verification");
    }
  }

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
          <h2 className="text-lg font-semibold">{status === "more_info" && state && state.outstanding.length > 0 ? state.outstanding.join(", ") : copy.label}</h2>
          <p className="mt-1 text-sm leading-6">{copy.description}</p>
          {state?.reviewNote && status !== "approved" && status !== "pending" ? <p className="mt-3 text-sm leading-6">{state.reviewNote}</p> : null}
          {showClock ? <Countdown deadline={deadline} onEnd={() => void expire()} /> : null}
          {status === "expired" ? <p className="mt-3 text-sm font-semibold">Your account is temporarily restricted because verification was not completed in 5 days. Upload the outstanding documents to restart the review.</p> : null}
        </div>
      </div>
    </section>
  );
}

function Countdown({ deadline, onEnd }: { deadline: string; onEnd: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  const [ended, setEnded] = useState(false);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const left = new Date(deadline).getTime() - now;
  useEffect(() => {
    if (left <= 0 && !ended) {
      setEnded(true);
      onEnd();
    }
  }, [left, ended, onEnd]);
  if (Number.isNaN(left) || left <= 0) return <p className="mt-3 text-sm font-semibold">The 5 days have ended. The dashboard is restricted until you submit the documents.</p>;
  const days = Math.floor(left / 86400000);
  const hours = Math.floor((left % 86400000) / 3600000);
  const minutes = Math.floor((left % 3600000) / 60000);
  const seconds = Math.floor((left % 60000) / 1000);
  return <p className="mt-3 text-sm font-semibold">{days} days, {hours} hours, {minutes} minutes, {seconds} seconds remaining</p>;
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
