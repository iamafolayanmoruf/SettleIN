"use client";

import { usePathname } from "next/navigation";
import { PresencePing } from "@/components/presence-ping";
import { SiteFooter } from "./footer";
import { SiteHeader } from "./header";
import { PwaRegister } from "./pwa";
import { ScrollTop } from "./scroll-top";

export function SiteChrome({ maintenance, children }: { maintenance: boolean; children: React.ReactNode }) {
  const path = usePathname();
  if (path.startsWith("/admin")) return <><PresencePing />{children}</>;
  if (maintenance && !path.startsWith("/login") && !path.startsWith("/create-account") && !path.startsWith("/auth")) {
    return (
      <main id="main" className="grid min-h-dvh place-items-center px-6 text-center">
        <div className="max-w-md">
          <p className="text-sm font-semibold text-primary">SettlingIN</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.04em]">We’ll be back shortly</h1>
          <p className="mt-3 text-sm leading-6 text-muted">The platform is in maintenance. Accounts and requests are unchanged.</p>
        </div>
      </main>
    );
  }
  return (
    <div className="flex min-h-full flex-col">
      <PresencePing />
      <SiteHeader />
      <main id="main" className="flex-1">{children}</main>
      <SiteFooter />
      <ScrollTop />
      <PwaRegister />
    </div>
  );
}
