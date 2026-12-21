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

const memberNav: { href: string; label: string; icon: string }[] = [
  { href: "/dashboard", label: "Dashboard", icon: "/dashboard/icons/d4c00df4275a6676.svg" },
  { href: "/dashboard/bookings", label: "My Requests", icon: "/dashboard/icons/aea24a6928eef684.svg" },
  { href: "/knowledge", label: "Knowledge Centre", icon: "/dashboard/icons/5fc0ebfd62db854d.svg" },
  { href: "/dashboard/assistant", label: "SettlingAI", icon: "/dashboard/icons/02860081195e5cff.svg" },
  { href: "/blog", label: "Community", icon: "/dashboard/icons/2de408b6937ddf4c.svg" },
  { href: "/dashboard/support", label: "Messages", icon: "/dashboard/icons/ffc7bc4645e9c565.svg" },
  { href: "/dashboard/career", label: "Saved Items", icon: "/dashboard/icons/462af97bc26a839e.svg" },
  { href: "/dashboard/profile", label: "My Documents", icon: "/dashboard/icons/5fc0ebfd62db854d.svg" },
  { href: "/dashboard/notifications", label: "Notifications", icon: "/dashboard/icons/e1a93200c41ff10d.svg" },
  { href: "/help", label: "Help Centre", icon: "/dashboard/icons/afb9dc7dfd2d76d9.svg" },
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

  if (!partner) {
    return (
      <MemberShell account={account} open={open} setOpen={setOpen} pathname={pathname} unread={accountNotices.filter((notice) => !notice.read).length} noticeOpen={noticeOpen} setNoticeOpen={setNoticeOpen} notices={notices} accountNotices={accountNotices} avatarUrl={avatarUrl} onRead={() => { markAccountNoticesRead(accountNotices.map((notice) => notice.id)); setAccountNotices((current) => current.map((notice) => ({ ...notice, read: true }))); }} logout={() => void logout()}>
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
                        {notice.href ? <Link href={notice.href} className="block" onClick={() => setNoticeOpen(false)}><span className="font-semibold">{notice.title}</span><span className="mt-1 block text-muted">{notice.body}</span></Link> : <><span className="font-semibold">{notice.title}</span><span className="mt-1 block text-muted">{notice.body}</span></>}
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

function MemberShell({
  account,
  children,
  open,
  setOpen,
  pathname,
  unread,
  noticeOpen,
  setNoticeOpen,
  notices,
  accountNotices,
  avatarUrl,
  onRead,
  logout,
}: {
  account: AccountProfile;
  children: React.ReactNode;
  open: boolean;
  setOpen: (value: boolean) => void;
  pathname: string;
  unread: number;
  noticeOpen: boolean;
  setNoticeOpen: (value: boolean | ((value: boolean) => boolean)) => void;
  notices: { id: string; title: string; body: string }[];
  accountNotices: AccountNotice[];
  avatarUrl: string;
  onRead: () => void;
  logout: () => void;
}) {
  const name = [account.firstName, account.lastName].filter(Boolean).join(" ") || "Member";
  const title = memberNav.find((item) => item.href === pathname)?.label || "Dashboard";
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
          <Link href="/help" className="mt-4 inline-flex text-[11px] font-semibold text-[#2463eb]">Visit Help Centre →</Link>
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
          <Link href="/dashboard/assistant" className="hidden h-[42px] items-center gap-2 rounded-[10px] bg-[#2463eb] px-3 text-xs font-semibold text-white sm:inline-flex">
            <img src="/dashboard/icons/4cf9d83b3fdac3c0.svg" alt="" width={18} height={18} />
            Ask SettlingAI
          </Link>
          <button type="button" aria-label={unread ? `${unread} unread notifications` : "Notifications"} aria-expanded={noticeOpen} onClick={() => { setNoticeOpen((value) => !value); onRead(); }} className="relative grid h-10 w-10 place-items-center">
            <img src="/dashboard/icons/486366d6e0fb65cb.svg" alt="" width={20} height={20} />
            {unread ? <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-[#2463eb]" /> : null}
          </button>
          <Link href="/dashboard/support" aria-label="Messages" className="grid h-10 w-10 place-items-center"><img src="/dashboard/icons/cf2c47cd83e0d072.svg" alt="" width={20} height={20} /></Link>
          {noticeOpen ? (
            <div className="absolute top-[76px] right-4 z-30 w-80 rounded-2xl border border-[#e6ecf3] bg-white p-4 shadow-xl">
              <p className="font-semibold">Notifications</p>
              <ul className="mt-3 grid gap-3">
                {accountNotices.slice(0, 4).map((notice) => <li key={notice.id} className="text-sm">{notice.href ? <Link href={notice.href} className="block" onClick={() => setNoticeOpen(false)}><span className="font-semibold">{notice.title}</span><span className="mt-1 block text-[#6d7f96]">{notice.body}</span></Link> : <><span className="font-semibold">{notice.title}</span><span className="mt-1 block text-[#6d7f96]">{notice.body}</span></>}</li>)}
                {notices.slice(0, 4).map((notice) => <li key={notice.id} className="text-sm"><span className="font-semibold">{notice.title}</span><span className="mt-1 block text-[#6d7f96]">{notice.body}</span></li>)}
                {accountNotices.length + notices.length === 0 ? <li className="text-sm text-[#6d7f96]">You are up to date.</li> : null}
              </ul>
              <Link href="/dashboard/notifications" className="mt-3 inline-flex text-sm font-semibold text-[#2463eb]">View notifications →</Link>
            </div>
          ) : null}
          <Link href="/dashboard/profile" className="flex items-center gap-2">
            <span className="grid h-10 w-10 place-items-center overflow-hidden rounded-full bg-[#e7f0ff]">{avatarUrl ? <img src={avatarUrl} alt="" className="h-full w-full object-cover" /> : <img src="/dashboard/icons/30f1799d290a05db.svg" alt="" width={20} height={20} />}</span>
            <span className="hidden text-left sm:block"><span className="block text-xs font-semibold">{name}</span><span className="block text-[11px] text-[#6d7f96]">Newcomer</span></span>
          </Link>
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
