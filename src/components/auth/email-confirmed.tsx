"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Logo } from "@/components/marketing/logo";
import { ThemeToggle } from "@/components/marketing/theme";
import { Button } from "@/components/ui/button";

export function EmailConfirmed({ next }: { next: string }) {
  const router = useRouter();

  useEffect(() => {
    const timer = window.setTimeout(() => router.push(next), 2200);
    return () => window.clearTimeout(timer);
  }, [next, router]);

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 py-6">
      <div className="flex items-center justify-between">
        <Logo />
        <ThemeToggle />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-accent text-accent-foreground">
          <Check className="h-8 w-8" aria-hidden="true" />
        </span>
        <h1 className="mt-6 text-4xl font-semibold tracking-[-0.04em] text-balance">Email confirmed</h1>
        <p className="mt-4 max-w-md text-lg leading-8 text-muted">
          Welcome to SettlingIN. Your email is confirmed and you are signed in.
        </p>
        <Button type="button" className="mt-8 w-full max-w-sm" onClick={() => router.push(next)}>
          Continue
        </Button>
      </div>
    </div>
  );
}
