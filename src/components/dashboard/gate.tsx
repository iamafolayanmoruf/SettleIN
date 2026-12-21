"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { currentAccount } from "@/lib/auth/client";
import type { AccountProfile } from "@/lib/auth/types";
import { DashboardFrame, DashboardSkeleton } from "./frame";

export function DashboardGate({ children }: { children: (account: AccountProfile) => React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [account, setAccount] = useState<AccountProfile | null | undefined>(undefined);

  useEffect(() => {
    void currentAccount().then(async (profile) => {
      if (!profile) {
        router.replace(`/login?next=${encodeURIComponent(`${pathname}${window.location.search}`)}`);
        return;
      }
      if (profile.accountType === "partner" && profile.verificationStatus !== "approved" && profile.verificationStatus !== "expired" && profile.verificationStatus !== "more_info") {
        router.replace("/partner/onboarding");
        return;
      }
      if (profile.accountType === "partner" && (profile.verificationStatus === "expired" || profile.verificationStatus === "more_info") && pathname !== "/dashboard/verification") {
        router.replace("/dashboard/verification");
        return;
      }
      setAccount(profile);
    });
  }, [router, pathname]);

  if (!account) return <DashboardSkeleton />;
  return <DashboardFrame account={account}>{children(account)}</DashboardFrame>;
}
