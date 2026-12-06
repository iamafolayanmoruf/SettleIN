"use client";

import {
  Bell,
  CalendarDays,
  CircleHelp,
  LifeBuoy,
  ClipboardList,
  Briefcase,
  House,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Sparkles,
  Star,
  UserRound,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AssistantDock } from "@/components/assistant/dock";
import { ThemeToggle } from "@/components/marketing/theme";
import { signOut } from "@/lib/auth/client";
import { useVerificationAttention } from "@/components/partner/verification-banner";
import { loadAccountNotices, markAccountNoticesRead, type AccountNotice } from "@/lib/partner/notices";
import type { AccountProfile } from "@/lib/auth/types";
import { greeting, initials, loadNotices, todayLabel } from "@/lib/dashboard/model";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; icon: LucideIcon };

const individualNav: Item[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/bookings", label: "My Bookings", icon: CalendarDays },
  { href: "/dashboard/accommodation", label: "Accommodation", icon: House },
  { href: "/dashboard/career", label: "My Career", icon: Briefcase },
  { href: "/dashboard/checklist", label: "Settlement Checklist", icon: ClipboardList },
  { href: "/dashboard/services", label: "Services", icon: Sparkles },
  { href: "/dashboard/support", label: "Support team", icon: LifeBuoy },
  { href: "/dashboard/notifications", label: "Notifications", icon: Bell },
  { href: "/dashboard/profile", label: "Profile", icon: UserRound },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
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
  const items = partner ? partnerNav : individualNav;
  const [open, setOpen] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(account.avatarUrl);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const notices = loadNotices(account.email);
  const [accountNotices, setAccountNotices] = useState<AccountNotice[]>([]);
  const unread = notices.filter((notice) => !notice.read).length + accountNotices.filter((notice) => !notice.read).length;
  const attention = useVerificationAttention();

  useEffect(() => {
    setOpen(false);
    setNoticeOpen(false);
  }, [pathname]);

  useEffect(() => {
    void loadAccountNotices().then(setAccountNotices);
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
          <p className="hidden text-sm text-muted sm:block">
            {greeting()} · {todayLabel()}
          </p>
          <div className="ml-auto flex items-center gap-2">
            <AdminDashboardLink />
            <ThemeToggle />
            <div className="relative">
              <button type="button" aria-label={unread ? `${unread} unread notifications` : "Notifications"} aria-expanded={noticeOpen} onClick={() => {
                setNoticeOpen((value) => !value);
                markAccountNoticesRead(accountNotices.map((notice) => notice.id));
                setAccountNotices((current) => current.map((notice) => ({ ...notice, read: true })));
              }} className="relative grid h-11 w-11 place-items-center rounded-full border border-border bg-surface">
                <Bell className="h-4 w-4" />
                {unread ? <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-primary" /> : null}
              </button>
              {noticeOpen ? (
                <div className="absolute right-0 mt-2 w-80 rounded-3xl border border-border bg-surface p-4 shadow-[0_24px_60px_-36px_rgba(16,35,58,0.45)]">
                  <p className="font-semibold">Notifications</p>
                  <ul className="mt-3 grid gap-3">
                    {accountNotices.slice(0, 3).map((notice) => (
                      <li key={notice.id} className="text-sm leading-6">
                        <span className="font-semibold">{notice.title}</span>
                        <span className="mt-1 block text-muted">{notice.body}</span>
                      </li>
                    ))}
                    {notices.slice(0, 3).map((notice) => (
                      <li key={notice.id} className="text-sm leading-6">
                        <span className="font-semibold">{notice.title}</span>
                        <span className="mt-1 block text-muted">{notice.body}</span>
                      </li>
                    ))}
                  </ul>
                  <Link href="/dashboard/notifications" className="mt-3 inline-flex text-sm font-semibold text-primary">
                    View all
                  </Link>
                </div>
              ) : null}
            </div>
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
    <div className="min-h-dvh bg-background lg:pl-64">
      <div className="mx-auto grid max-w-5xl gap-4 px-4 py-10">
        <div className="h-10 w-64 animate-pulse rounded-2xl bg-card" />
        <div className="h-40 animate-pulse rounded-[1.75rem] bg-card" />
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="h-28 animate-pulse rounded-[1.35rem] bg-card" />
          <div className="h-28 animate-pulse rounded-[1.35rem] bg-card" />
          <div className="h-28 animate-pulse rounded-[1.35rem] bg-card" />
        </div>
      </div>
    </div>
  );
}
