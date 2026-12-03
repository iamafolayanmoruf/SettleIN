"use client";

import { Bell, LayoutDashboard, LogOut, Menu, Settings, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { currentAccount, signOut } from "@/lib/auth/client";
import type { AccountProfile } from "@/lib/auth/types";
import { initials, loadNotices } from "@/lib/dashboard/model";
import { cn } from "@/lib/utils";

const more = [
  { href: "/services", label: "Services" },
  { href: "/about", label: "About" },
  { href: "/knowledge", label: "Knowledge" },
  { href: "/blog", label: "Blog" },
  { href: "/contact", label: "Contact" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const partners = pathname.startsWith("/partner");
  const [promo, setPromo] = useState(true);
  const [open, setOpen] = useState(false);
  const [account, setAccount] = useState<AccountProfile | null | undefined>(undefined);
  const accountType = account?.accountType;
  const ready = account !== undefined;
  const showPersonal = ready && accountType !== "partner";
  const showPartners = ready && accountType !== "individual";

  useEffect(() => {
    void currentAccount().then(setAccount);
  }, [pathname]);

  return (
    <header className="sticky top-0 z-50 bg-background">
      {promo ? (
        <div className="relative bg-card px-10 py-2.5 text-center text-sm text-foreground">
          <p>
            {accountType === "partner" ? "The mobile apps are on the way. Your partner desk is ready on the web." : "The mobile apps are on the way. Start your settlement plan on the web."}{" "}
            <Link href={accountType === "partner" ? "/partner" : "/get-started"} className="font-semibold underline underline-offset-2">
              Learn more
            </Link>
          </p>
          <button
            type="button"
            aria-label="Dismiss announcement"
            onClick={() => setPromo(false)}
            className="absolute top-1/2 right-4 -translate-y-1/2 rounded-md p-1 text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      <div className="mx-auto flex h-[4.5rem] max-w-[90rem] items-center justify-between gap-4 px-4 md:px-8">
        <div className="flex items-center gap-3 md:gap-5">
          <LogoMark href={accountType === "partner" ? "/partner" : "/"} />
          <div className="hidden items-center gap-1 sm:flex" role="navigation" aria-label="Audience">
            {showPersonal ? (
              <Link
                href="/"
                aria-current={!partners ? "page" : undefined}
                className={cn("rounded-xl px-4 py-2 text-sm font-semibold", partners ? "text-foreground" : "bg-card text-foreground")}
              >
                Personal
              </Link>
            ) : null}
            {showPartners ? (
              <Link
                href="/partner"
                aria-current={partners ? "page" : undefined}
                className={cn("rounded-xl px-4 py-2 text-sm font-semibold", partners ? "bg-card text-foreground" : "text-foreground")}
              >
                Partners
              </Link>
            ) : null}
          </div>
        </div>

        <div className="hidden items-center gap-2 md:flex">
          <Link href="/help" aria-current={pathname === "/help" ? "page" : undefined} className="rounded-xl bg-card px-4 py-2 text-sm font-semibold">
            Help
          </Link>
          <AccountLinks account={account} />
        </div>

        <button
          type="button"
          className="grid h-11 w-11 place-items-center rounded-xl bg-card md:hidden"
          aria-expanded={open}
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open ? (
        <nav aria-label="Mobile" className="border-t border-border px-4 py-4 md:hidden">
          <div className="grid gap-2">
            {showPersonal ? (
              <Link href="/" className="rounded-xl bg-card px-4 py-3 font-semibold" onClick={() => setOpen(false)}>
                Personal
              </Link>
            ) : null}
            {showPartners ? (
              <Link href="/partner" className="rounded-xl px-4 py-3 font-semibold" onClick={() => setOpen(false)}>
                Partners
              </Link>
            ) : null}
            {more.filter((item) => accountType !== "partner" || item.href !== "/services").map((item) => (
              <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined} className="rounded-xl px-4 py-3 font-semibold" onClick={() => setOpen(false)}>
                {item.label}
              </Link>
            ))}
            <Link href="/help" className="rounded-xl px-4 py-3 font-semibold" onClick={() => setOpen(false)}>
              Help
            </Link>
            <AccountLinks account={account} mobile onNavigate={() => setOpen(false)} />
          </div>
        </nav>
      ) : null}
    </header>
  );
}

function AccountLinks({ account, mobile = false, onNavigate }: { account: AccountProfile | null | undefined; mobile?: boolean; onNavigate?: () => void }) {
  const router = useRouter();
  if (account === undefined) return <span className={mobile ? "h-12" : "h-11 w-24"} aria-hidden="true" />;
  if (!account) {
    return (
      <>
        <Link href="/login" onClick={onNavigate} className={mobile ? "rounded-xl px-4 py-3 font-semibold" : "px-3 py-2 text-sm font-semibold"}>
          Sign in
        </Link>
        <Link href="/create-account" onClick={onNavigate} className={mobile ? "rounded-xl bg-primary px-4 py-3 text-center font-semibold text-primary-foreground" : "rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"}>
          Create account
        </Link>
      </>
    );
  }
  const unread = loadNotices(account.email).filter((notice) => !notice.read).length;
  if (mobile) {
    return (
      <>
        <Link href="/dashboard" onClick={onNavigate} className="rounded-xl px-4 py-3 font-semibold">Dashboard</Link>
        <Link href="/dashboard/notifications" onClick={onNavigate} className="rounded-xl px-4 py-3 font-semibold">Notifications{unread ? ` (${unread})` : ""}</Link>
        <Link href="/dashboard/settings" onClick={onNavigate} className="rounded-xl px-4 py-3 font-semibold">Settings</Link>
        <button
          type="button"
          className="rounded-xl px-4 py-3 text-left font-semibold"
          onClick={() => {
            onNavigate?.();
            void signOut().then(() => router.push("/login"));
          }}
        >
          Logout
        </button>
      </>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <Link href="/dashboard/notifications" aria-label={unread ? `${unread} unread notifications` : "Notifications"} className="relative grid h-11 w-11 place-items-center rounded-full border border-border bg-surface">
        <Bell className="h-4 w-4" />
        {unread ? <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-primary" /> : null}
      </Link>
      <Link href="/dashboard" className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold">
        <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
        Dashboard
      </Link>
      <Link href="/dashboard/settings" aria-label="Settings" className="grid h-11 w-11 place-items-center rounded-full border border-border bg-surface">
        <Settings className="h-4 w-4" />
      </Link>
      <Link href="/dashboard/profile" aria-label="Profile" className="grid h-11 w-11 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
        {initials(account)}
      </Link>
      <button type="button" aria-label="Logout" className="grid h-11 w-11 place-items-center rounded-full border border-border" onClick={() => void signOut().then(() => router.push("/login"))}>
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  );
}

function LogoMark({ href }: { href: string }) {
  return (
    <Link href={href} className="font-heading text-[1.45rem] leading-none font-extrabold tracking-[-0.05em] text-primary">
      SettlingIN
    </Link>
  );
}
