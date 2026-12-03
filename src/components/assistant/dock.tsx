"use client";

import { Minus, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { AccountProfile } from "@/lib/auth/types";
import { SettlingAssistant } from "./chat";

export function AssistantDock({ account }: { account: AccountProfile }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  if (account.accountType !== "individual" || pathname === "/dashboard/assistant") return null;

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="fixed right-4 bottom-4 z-30 inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-[0_16px_40px_-24px_rgba(11,99,243,0.8)]">
        <Sparkles className="h-4 w-4" aria-hidden="true" />
        Ask SettlingAI
      </button>
    );
  }

  return (
    <div className="fixed right-3 bottom-3 z-30 flex h-[min(34rem,calc(100dvh-5rem))] w-[min(24rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-[1.5rem] border border-border bg-background shadow-[0_24px_60px_-28px_rgba(16,35,58,0.45)]">
      <div className="flex items-center justify-end gap-1 px-2 py-1">
        <Link href="/dashboard/assistant" className="px-2 text-xs font-semibold text-primary">Open full chat</Link>
        <button type="button" aria-label="Minimise SettlingAI" onClick={() => setOpen(false)} className="grid h-9 w-9 place-items-center rounded-full hover:bg-card">
          <Minus className="h-4 w-4" />
        </button>
        <button type="button" aria-label="Close SettlingAI" onClick={() => setOpen(false)} className="grid h-9 w-9 place-items-center rounded-full hover:bg-card">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 px-2 pb-2">
        <SettlingAssistant account={account} compact />
      </div>
    </div>
  );
}
