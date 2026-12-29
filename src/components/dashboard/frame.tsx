"use client";

import {
  Bell,
  CalendarDays,
  CircleHelp,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Star,
  UserRound,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AssistantDock } from "@/components/assistant/dock";
import { ThemeToggle } from "@/components/marketing/theme";
import { membershipLabel, signOut } from "@/lib/auth/client";
import { useVerificationAttention } from "@/components/partner/verification-banner";
import { NotificationBell } from "@/components/notifications/bell";
import type { AccountProfile } from "@/lib/auth/types";
import { greeting, initials, todayLabel } from "@/lib/dashboard/model";
import { VerifiedPartnerBadge } from "@/components/partner/verified-badge";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; icon: LucideIcon };

const memberNav: { href: string; label: string; icon: string }[] = [
  { href: "/dashboard", label: "Dashboard", icon: "/dashboard/icons/d4c00df4275a6676.svg" },
  { href: "/dashboard/bookings", label: "My Requests", icon: "/dashboard/icons/aea24a6928eef684.svg" },
  { href: "/airport-pickup", label: "Airport Pickup", icon: "/dashboard/icons/1b04697303b23287.svg" },
  { href: "/accommodation", label: "Accommodation Assistant", icon: "/dashboard/icons/95ae1c335291eefb.svg" },
  { href: "/recruitment", label: "Job Support", icon: "/dashboard/icons/5334b0af52859d2d.svg" },
  { href: "/dashboard/payments", label: "Payments", icon: "/dashboard/icons/aea24a6928eef684.svg" },
  { href: "/knowledge", label: "Knowledge Centre", icon: "/dashboard/icons/5fc0ebfd62db854d.svg" },
  { href: "/dashboard/assistant", label: "SettlingAI", icon: "/dashboard/icons/02860081195e5cff.svg" },
  { href: "/dashboard#become-partner", label: "Become a Partner", icon: "/dashboard/icons/3b5d943aa521724f.svg" },
  { href: "/dashboard/settings", label: "Settings", icon: "/dashboard/icons/da6f8357d75fc1ec.svg" },
];

const partnerNav: Item[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/requests", label: "Booking Requests", icon: ClipboardList },
  { href: "/dashboard/earnings", label: "Earnings", icon: Wallet },
  { href: "/dashboard/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/dashboard/reviews", label: "Reviews", icon: Star },
  { href: "/dashboard/verification", label: "Verification", icon: UserRound },
  { href: "/dashboard/payouts", label: "Payouts", icon: Wallet },
  { href: "/dashboard/notifications", label: "Notifications", icon: Bell },
  { href: "/dashboard/profile", label: "Profile", icon: UserRound },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export function DashboardFrame({ account, children }: { account: AccountProfile; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const partner = account.accountType === "partner";
  const items = partnerNav;
  const [open, setOpen] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(account.avatarUrl);
  const attention = useVerificationAttention();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    function onProfile(event: Event) {
      const next = (event as CustomEvent<{ avatarUrl?: string }>).detail?.avatarUrl;
      if (next) setAvatarUrl(next);
    }
    window.addEventListener("settlingin-profile", onProfile);
    return () => window.removeEventListener("settlingin-profile", onProfile);
  }, []);

  async function logout() {
    await signOut();
    router.replace("/login");
  }

  if (!partner) {
    return (
      <MemberShell account={account} open={open} setOpen={setOpen} pathname={pathname} avatarUrl={avatarUrl} logout={() => void logout()}>
        {children}
      </MemberShell>
    );
  }

  return (
    <div className="min-h-dvh bg-background">
      <aside className={cn("fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-border bg-surface px-4 py-6 transition-transform lg:translate-x-0", open ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex items-center justify-between px-2">
          <Link href="/dashboard" className="font-heading text-xl font-extrabold tracking-[-0.05em] text-primary">
            SettlingIN
          </Link>
          <button type="button" className="grid h-10 w-10 place-items-center rounded-full lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)}>
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-6 px-2 text-xs font-semibold tracking-wide text-muted uppercase">{partner ? "Partner" : "Your plan"}</p>
        <nav className="mt-3 grid gap-1" aria-label="Dashboard">
          {items.map((item) => {
            const active = pathname === item.href;
            return (
              <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={cn("flex min-h-11 items-center gap-3 rounded-2xl px-3 text-sm font-semibold", active ? "bg-lavender text-primary" : "text-foreground hover:bg-card")}>
                <item.icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
                {partner && item.href === "/dashboard/verification" && attention > 0 ? <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] font-semibold text-primary-foreground">{attention}</span> : null}
              </Link>
            );
          })}
          <Link href="/help" className="flex min-h-11 items-center gap-3 rounded-2xl px-3 text-sm font-semibold hover:bg-card">
            <CircleHelp className="h-4 w-4" aria-hidden="true" />
            Help Centre
          </Link>
        </nav>
        <button type="button" onClick={() => void logout()} className="mt-auto flex min-h-11 items-center gap-3 rounded-2xl px-3 text-sm font-semibold hover:bg-card">
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Logout
        </button>
      </aside>
      {open ? <button type="button" aria-label="Close menu" className="fixed inset-0 z-30 bg-[#10233a]/40 lg:hidden" onClick={() => setOpen(false)} /> : null}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-[4.5rem] items-center justify-between gap-3 border-b border-border bg-background/90 px-4 backdrop-blur md:px-8">
          <button type="button" className="grid h-11 w-11 place-items-center rounded-full border border-border bg-surface lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}>
            <Menu className="h-4 w-4" />
          </button>
          <div className="hidden min-w-0 items-center gap-2 sm:flex">
            <p className="text-sm text-muted">
              {greeting()} · {todayLabel()}
            </p>
            <p className="truncate text-sm font-semibold">{[account.firstName, account.lastName].filter(Boolean).join(" ")}</p>
            {account.partnerVerified ? <VerifiedPartnerBadge /> : null}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <AdminDashboardLink />
            <ThemeToggle />
            <NotificationBell />
            <Link href="/dashboard/settings" aria-label="Settings" className="grid h-11 w-11 place-items-center rounded-full border border-border bg-surface">
              <Settings className="h-4 w-4" />
            </Link>
            <Link href="/dashboard/profile" className="grid h-11 w-11 place-items-center overflow-hidden rounded-full bg-primary text-sm font-semibold text-primary-foreground" aria-label="Profile">
              {avatarUrl ? <img src={avatarUrl} alt="" className="h-full w-full object-cover" /> : initials(account)}
            </Link>
          </div>
        </header>
        <div className="mx-auto max-w-5xl px-4 py-8 md:px-8 md:py-10">{children}</div>
      </div>
      <AssistantDock account={account} />
    </div>
  );
}

function MemberShell({
  account,
  children,
  open,
  setOpen,
  pathname,
  avatarUrl,
  logout,
}: {
  account: AccountProfile;
  children: React.ReactNode;
  open: boolean;
  setOpen: (value: boolean) => void;
  pathname: string;
  avatarUrl: string;
  logout: () => void;
}) {
  const name = [account.firstName, account.lastName].filter(Boolean).join(" ") || "Member";
  const title = memberNav.find((item) => item.href === pathname)?.label || "Dashboard";
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const standing = membershipLabel(account.createdAt);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    function close(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);
  return (
    <div data-app-shell className="min-h-dvh bg-[#f8fafd] text-[#102443]">
      <aside className={cn("fixed inset-y-0 left-0 z-40 flex w-56 flex-col overflow-y-auto border-r border-[#e6ecf3] bg-white px-3 py-6 transition-transform lg:translate-x-0", open ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex items-center justify-between px-2">
          <Link href="/dashboard" className="flex items-center gap-2">
            <span className="grid h-[34px] w-[34px] place-items-center rounded-[10px] bg-[#2463eb]"><img src="/dashboard/icons/bf60424061e7553a.svg" alt="" width={20} height={20} /></span>
            <span className="text-[19px] font-bold tracking-[-0.03em]">SettlingIN</span>
          </Link>
          <button type="button" className="grid h-9 w-9 place-items-center rounded-full lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)}><X className="h-4 w-4" /></button>
        </div>
        <p className="mt-6 px-3 text-[9px] font-bold tracking-wide text-[#9aaabd]">YOUR PERSONAL RELOCATION HUB</p>
        <nav className="mt-3 grid gap-1" aria-label="Dashboard">
          {memberNav.map((item, index) => {
            const active = pathname === item.href && memberNav.findIndex((entry) => entry.href === item.href) === index;
            return (
              <Link key={item.label} href={item.href} aria-current={active ? "page" : undefined} className={cn("flex h-10 items-center gap-3 rounded-[10px] px-3 text-[13px]", active ? "bg-[#eaf2ff] font-semibold text-[#2463eb]" : "font-medium text-[#53657c] hover:bg-[#f7f9fc]")}>
                <img src={item.icon} alt="" width={18} height={18} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto rounded-[14px] bg-[#f1f6ff] p-4">
          <p className="text-[13px] font-bold">Here when you need us</p>
          <p className="mt-2 text-xs leading-5 text-[#6d7f96]">Questions about your move? We&apos;re happy to help.</p>
          <Link href="/dashboard/assistant" className="mt-4 inline-flex text-[11px] font-semibold text-[#2463eb]">Ask SettlingAI →</Link>
        </div>
        <button type="button" onClick={logout} className="mt-3 flex h-10 items-center gap-3 rounded-[10px] px-3 text-[13px] font-medium text-[#53657c] hover:bg-[#f7f9fc]">
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Logout
        </button>
      </aside>
      {open ? <button type="button" aria-label="Close menu" className="fixed inset-0 z-30 bg-[#10233a]/40 lg:hidden" onClick={() => setOpen(false)} /> : null}
      <div className="lg:pl-56">
        <header className="relative sticky top-0 z-20 flex h-[76px] items-center gap-3 border-b border-[#e6ecf3] bg-white px-4 md:px-6">
          <button type="button" className="grid h-10 w-10 place-items-center rounded-[10px] border border-[#e6ecf3] lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu className="h-4 w-4" /></button>
          <p className="text-sm font-semibold">{title}</p>
          <form action="/knowledge" className="relative mx-auto hidden h-[42px] w-[254px] md:block" role="search">
            <img src="/dashboard/icons/6cd0ed0c11e860a3.svg" alt="" width={18} height={18} className="absolute top-[11px] left-3" />
            <label className="sr-only" htmlFor="member-search">Search</label>
            <input id="member-search" name="q" placeholder="Search anything..." className="h-[42px] w-full rounded-[10px] border border-[#e6ecf3] bg-[#f7f9fc] pr-3 pl-10 text-xs" />
          </form>
          <AdminDashboardLink />
          <NotificationBell tone="dashboard" />
          <Link href="/dashboard/assistant" className="hidden h-[42px] items-center gap-2 rounded-[10px] bg-[#2463eb] px-3 text-xs font-semibold text-white sm:inline-flex">
            <img src="/dashboard/icons/4cf9d83b3fdac3c0.svg" alt="" width={18} height={18} />
            Ask SettlingAI
          </Link>
          <div className="relative" ref={menuRef}>
            <button type="button" className="flex items-center gap-2" aria-expanded={menuOpen} aria-haspopup="menu" aria-label="Account menu" onClick={() => setMenuOpen((open) => !open)}>
              <span className="grid h-10 w-10 place-items-center overflow-hidden rounded-full bg-[#e7f0ff]">{avatarUrl ? <img src={avatarUrl} alt="" className="h-full w-full object-cover" /> : <img src="/dashboard/icons/30f1799d290a05db.svg" alt="" width={20} height={20} />}</span>
              <span className="hidden text-left sm:block"><span className="block text-xs font-semibold">{name}</span><span className="block text-[11px] text-[#6d7f96]">{standing}</span></span>
            </button>
            {menuOpen ? (
              <div role="menu" className="absolute right-0 z-30 mt-2 w-44 rounded-2xl border border-[#e6ecf3] bg-white p-2 shadow-lg">
                <Link href="/dashboard/profile" role="menuitem" className="flex min-h-10 items-center rounded-xl px-3 text-sm font-semibold hover:bg-[#f7f9fc]" onClick={() => setMenuOpen(false)}>Profile</Link>
                <button type="button" role="menuitem" className="flex min-h-10 w-full items-center rounded-xl px-3 text-left text-sm font-semibold hover:bg-[#f7f9fc]" onClick={logout}>Logout</button>
              </div>
            ) : null}
          </div>
        </header>
        <div className="px-4 py-6 md:px-7">{children}</div>
      </div>
    </div>
  );
}

function AdminDashboardLink() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    void fetch("/api/admin/claim").then(async (response) => {
      if (!response.ok) return;
      const body = (await response.json()) as { admin?: boolean };
      setShow(body.admin === true);
    }).catch(() => undefined);
  }, []);
  if (!show) return null;
  return <Link href="/admin" className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Admin dashboard</Link>;
}

export function DashboardSkeleton() {
  return (
    <div className="min-h-dvh bg-[#f8fafd] lg:pl-56">
      <div className="fixed inset-y-0 left-0 hidden w-56 border-r border-[#e6ecf3] bg-white lg:block" />
      <div className="grid gap-4 px-4 py-6 md:px-6">
        <div className="h-16 animate-pulse rounded-3xl bg-white" />
        <div className="h-44 animate-pulse rounded-3xl bg-white" />
        <div className="grid gap-3 sm:grid-cols-5">
          <div className="h-24 animate-pulse rounded-2xl bg-white" />
          <div className="h-24 animate-pulse rounded-2xl bg-white" />
          <div className="h-24 animate-pulse rounded-2xl bg-white" />
          <div className="h-24 animate-pulse rounded-2xl bg-white" />
          <div className="h-24 animate-pulse rounded-2xl bg-white" />
        </div>
      </div>
    </div>
  );
}
