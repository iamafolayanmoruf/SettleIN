export type VerificationState = {
  status: string;
  deadline: string;
  reviewNote: string;
  outstanding: string[];
  reminders: string[];
  expired: boolean;
};

export const verificationCopy: Record<string, { label: string; description: string; tone: string }> = {
  draft: { label: "Draft", description: "Verification has not started.", tone: "bg-card text-foreground" },
  not_submitted: { label: "Draft", description: "Verification has not started.", tone: "bg-card text-foreground" },
  in_progress: { label: "In Progress", description: "Your application is started. Submit it when every step is complete.", tone: "bg-primary/10 text-primary" },
  pending: { label: "Under Review", description: "The verification team is reviewing your documents. This usually takes 24–72 hours.", tone: "bg-amber-100 text-amber-950" },
  more_info: { label: "Additional Information Required", description: "Upload only the document named below. You have 5 days. Everything already accepted stays saved.", tone: "bg-orange-100 text-orange-950" },
  expired: { label: "Verification Expired", description: "The 5 days ended before the documents were uploaded. Your dashboard is temporarily restricted until you submit them.", tone: "bg-red-100 text-red-900" },
  rejected: { label: "Rejected", description: "The application was not approved. Update what was asked for and submit again.", tone: "bg-red-100 text-red-900" },
  approved: { label: "Verification Complete", description: "Your SettlingIN partner account is verified. You can use the dashboard and receive customer requests.", tone: "bg-emerald-100 text-emerald-950" },
};

export function verificationCopyFor(status: string) {
  return verificationCopy[status] ?? verificationCopy.draft;
}

export function portalOpen(status: string) {
  return status === "approved" || status === "more_info" || status === "expired";
}

let pending: Promise<VerificationState> | null = null;

export function loadVerificationState(force = false) {
  if (force) pending = null;
  if (!pending) {
    pending = fetch("/api/partner/verification-status")
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as Partial<VerificationState> | null;
        return {
          status: body?.status || "draft",
          deadline: body?.deadline || "",
          reviewNote: body?.reviewNote || "",
          outstanding: Array.isArray(body?.outstanding) ? body.outstanding.map(String) : [],
          reminders: [],
          expired: Boolean(body?.expired),
        };
      })
      .catch(() => ({ status: "draft", deadline: "", reviewNote: "", outstanding: [], reminders: [], expired: false }));
  }
  return pending;
}
