"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { isPlatformAdminEmail } from "@/lib/admin/access";
import { currentAccount } from "@/lib/auth/client";
import type { AccountProfile } from "@/lib/auth/types";
import { DashboardFrame, DashboardSkeleton } from "./frame";

export function DashboardGate({ children }: { children: (account: AccountProfile) => React.ReactNode }) {
  const router = useRouter();
  const [account, setAccount] = useState<AccountProfile | null | undefined>(undefined);

  useEffect(() => {
    void currentAccount().then((profile) => {
      if (!profile) {
        router.replace("/login?next=/dashboard");
        return;
      }
      if (profile.emailVerified && isPlatformAdminEmail(profile.email)) {
        window.location.assign("/admin");
        return;
      }
      if (profile.accountType === "partner" && !["approved", "more_info", "expired"].includes(profile.verificationStatus)) {
        router.replace("/partner/onboarding");
        return;
      }
      setAccount(profile);
    });
  }, [router]);

  if (!account) return <DashboardSkeleton />;
  return <DashboardFrame account={account}>{children(account)}</DashboardFrame>;
}
