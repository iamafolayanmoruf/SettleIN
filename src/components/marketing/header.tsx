"use client";

import { ChevronDown, LayoutDashboard, LogOut, Menu, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { currentAccount, signInWithSocial, signOut } from "@/lib/auth/client";
import { rememberedAuthMethod } from "@/lib/auth/social-account";
import { ThemeToggle } from "@/components/marketing/theme";
import { NotificationBell } from "@/components/notifications/bell";
import type { AccountProfile } from "@/lib/auth/types";
import { cn } from "@/lib/utils";

const links = [
  { href: "/", label: "Home" },
  { href: "/services", label: "Services", menu: true },
  { href: "/business", label: "Business", partners: true },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
  { href: "/help", label: "Help Centre" },
];

const serviceLinks = [
  ["/airport-pickup", "Airport Pickup"],
  ["/accommodation", "Accommodation"],
  ["/recruitment", "Job Support"],
  ["/dashboard/assistant", "SettlingAI"],
  ["/assistance", "Personal Assistance"],
  ["/remote-it-support", "Remote IT Support & Device Assistance"],
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [solid, setSolid] = useState(pathname !== "/");
  const [account, setAccount] = useState<AccountProfile | null | undefined>(undefined);
  const accountType = account?.accountType;
  const home = pathname === "/";

  useEffect(() => {
    void currentAccount().then(setAccount);
  }, [pathname]);

  useEffect(() => {
    setOpen(false);
    setServicesOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!home) {
      setSolid(true);
      return;
    }
    const onScroll = () => setSolid(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [home]);

  const visible = links.filter((item) => !(item.partners && accountType === "individual"));

  return (
    <header className={cn("sticky top-0 z-50 transition-colors duration-300", solid ? "border-b border-border bg-background/90 backdrop-blur-md" : "bg-transparent")}>
      <div className="mx-auto flex h-[4.75rem] max-w-7xl items-center justify-between gap-3 px-4 md:px-8">
        <LogoMark href={accountType === "partner" ? "/business" : "/"} />
        <nav aria-label="Primary" className="hidden items-center gap-1 xl:flex">
          {visible.map((item) =>
            item.menu ? (
              <div key={item.href} className="relative" onMouseLeave={() => setServicesOpen(false)}>
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-sm font-semibold"
                  aria-expanded={servicesOpen}
                  onClick={() => setServicesOpen((value) => !value)}
                  onMouseEnter={() => setServicesOpen(true)}
                >
                  Services
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                </button>
                {servicesOpen ? (
                  <div className="absolute top-full left-0 z-20 w-64 rounded-2xl border border-border bg-surface p-2 shadow-[0_20px_50px_-30px_rgba(16,35,58,0.45)]">
                    {serviceLinks.map(([href, label]) => (
                      <Link key={href} href={href} className="block rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-card" onClick={() => setServicesOpen(false)}>
                        {label}
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : (
              <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined} className={cn("inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold", pathname === item.href ? "text-primary" : "text-foreground")}>
                {item.label}
              </Link>
            ),
          )}
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <NotificationBell />
          <button type="button" aria-label="Search guides" className="grid h-11 w-11 place-items-center rounded-full border border-border bg-surface/80" onClick={() => setSearchOpen(true)}>
            <Search className="h-4 w-4" />
          </button>
          {account === null ? (
            <Link href="/create-account" className="inline-flex min-h-11 items-center rounded-full bg-primary px-3 text-sm font-semibold text-primary-foreground xl:hidden">
              Create account
            </Link>
          ) : null}
          <AccountLinks account={account} />
          <button type="button" className="grid h-11 w-11 place-items-center rounded-full border border-border bg-surface xl:hidden" aria-expanded={open} aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen((value) => !value)}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {open ? (
        <nav aria-label="Mobile" className="border-t border-border bg-background px-4 py-4 xl:hidden">
          <div className="grid gap-1">
            {visible.map((item) => (
              <Link key={item.href} href={item.href} className="rounded-2xl px-4 py-3 text-base font-semibold" onClick={() => setOpen(false)}>
                {item.label}
              </Link>
            ))}
            <Link href="/remote-it-support" className="rounded-2xl px-4 py-3 text-base font-semibold" onClick={() => setOpen(false)}>
              Remote IT Support & Device Assistance
            </Link>
            <AccountLinks account={account} mobile onNavigate={() => setOpen(false)} />
          </div>
        </nav>
      ) : null}
      {searchOpen ? (
        <form action="/knowledge" className="border-t border-border bg-background px-4 py-4" role="search">
          <label className="mx-auto flex max-w-3xl items-center gap-3 rounded-full border border-border bg-surface px-4">
            <Search className="h-4 w-4 text-muted" aria-hidden="true" />
            <span className="sr-only">Search anything about settling in the UK</span>
            <input name="q" autoFocus placeholder="Search anything about settling in the UK..." className="min-h-12 w-full bg-transparent text-base outline-none" />
          </label>
        </form>
      ) : null}
    </header>
  );
}

function AccountLinks({ account, mobile = false, onNavigate }: { account: AccountProfile | null | undefined; mobile?: boolean; onNavigate?: () => void }) {
  const router = useRouter();
  if (account === undefined) return mobile ? null : <span className="hidden h-11 w-40 xl:inline-block" aria-hidden="true" />;
  if (!account) {
    return (
      <div className={mobile ? "grid gap-2 px-1 pt-2" : "hidden items-center gap-2 xl:flex"}>
        <Link
          href="/login"
          onClick={(event) => {
            onNavigate?.();
            if (rememberedAuthMethod() !== "google") return;
            event.preventDefault();
            void signInWithSocial("google", "login");
          }}
          className={mobile ? "rounded-full border border-border px-4 py-3 text-center font-semibold" : "inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold"}
        >
          Sign In
        </Link>
        <Link href="/create-account" onClick={onNavigate} className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">
          Create Free Account
        </Link>
      </div>
    );
  }
  if (mobile) {
    return (
      <>
        <Link href="/dashboard" onClick={onNavigate} className="rounded-2xl px-4 py-3 font-semibold">Dashboard</Link>
        <button type="button" className="rounded-2xl px-4 py-3 text-left font-semibold" onClick={() => { onNavigate?.(); void signOut().then(() => router.push("/login")); }}>
          Sign out
        </button>
      </>
    );
  }
  return (
    <div className="hidden items-center gap-2 xl:flex">
      <Link href="/dashboard" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">
        <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
        Dashboard
      </Link>
      <button type="button" aria-label="Sign out" className="grid h-11 w-11 place-items-center rounded-full border border-border bg-surface" onClick={() => void signOut().then(() => router.push("/login"))}>
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  );
}

function LogoMark({ href }: { href: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 font-heading text-xl font-extrabold tracking-[-0.04em] text-primary">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-sm text-primary-foreground" aria-hidden="true">⌂</span>
      SettlingIN
    </Link>
  );
}
