"use client";

import {
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Car,
  ClipboardList,
  FileText,
  HandHelping,
  House,
  Languages,
  Sparkles,
  Truck,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Plane,
  Search,
  Settings,
  Shield,
  Star,
  UserRound,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/marketing/theme";
import { signOut } from "@/lib/auth/client";
import { canPath, type Permission } from "@/lib/admin/rbac";
import { cn } from "@/lib/utils";

const deskKind: Record<string, string> = {
  "/admin/accommodation": "accommodation",
  "/admin/jobs": "job",
  "/admin/pickups": "pickup",
  "/admin/driving": "driving",
  "/admin/assistance": "assistance",
  "/admin/removals": "removals",
  "/admin/translation": "translation",
  "/admin/citizenship": "citizenship",
  "/admin/cleaning": "cleaning",
  "/admin/remote-software": "remote_software",
  "/admin/remote-it-support": "remote_software",
  "/admin/sponsorship-update": "remote_software",
  "/admin/career-transition": "career_transition",
  "/admin/skills": "skills",
  "/admin/messages": "support",
};

const groups: { title: string; items: { href: string; label: string; icon: LucideIcon }[] }[] = [
  { title: "Platform", items: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard }] },
  {
    title: "People",
    items: [
      { href: "/admin/users", label: "Users", icon: Users },
      { href: "/admin/partners", label: "Partners", icon: UserRound },
      { href: "/admin/verification", label: "Partner Applications", icon: Shield },
    ],
  },
  {
    title: "Operations",
    items: [
      { href: "/admin/accommodation", label: "Accommodation Requests", icon: House },
      { href: "/admin/pickups", label: "Airport Pickup Requests", icon: Plane },
      { href: "/admin/live-trips", label: "Live Trips", icon: Plane },
      { href: "/admin/jobs", label: "Job Requests", icon: Briefcase },
      { href: "/admin/driving", label: "Driving Lesson Requests", icon: Car },
      { href: "/admin/assistance", label: "Personal Assistant Requests", icon: HandHelping },
      { href: "/admin/removals", label: "Removals Requests", icon: Truck },
      { href: "/admin/translation", label: "Document Translation Requests", icon: Languages },
      { href: "/admin/cleaning", label: "Cleaner Requests", icon: Sparkles },
      { href: "/admin/remote-it-support", label: "Remote IT Support Requests", icon: Briefcase },
      { href: "/admin/sponsorship-update", label: "Sponsorship Update", icon: Briefcase },
      { href: "/admin/career-transition", label: "Career Transition Support", icon: Briefcase },
      { href: "/admin/skills", label: "Skills Development Requests", icon: BookOpen },
      { href: "/admin/cv", label: "UK CV Assistant Requests", icon: Briefcase },
    ],
  },
  {
    title: "Content",
    items: [
      { href: "/admin/guides", label: "Guides", icon: BookOpen },
      { href: "/admin/assistant", label: "SettlingAI", icon: Sparkles },
      { href: "/admin/messages", label: "Ticket", icon: MessageSquare },
      { href: "/admin/message-centre", label: "Message Centre", icon: MessageSquare },
      { href: "/admin/notifications", label: "Notifications", icon: Bell },
      { href: "/admin/reviews", label: "Reviews", icon: Star },
    ],
  },
  {
    title: "Finance",
    items: [
      { href: "/admin/payments", label: "Payments", icon: Wallet },
      { href: "/admin/cv-payments", label: "UK CV Payments", icon: Wallet },
      { href: "/admin/payouts", label: "Payouts", icon: Wallet },
      { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
      { href: "/admin/reports", label: "Reports", icon: FileText },
    ],
  },
  {
    title: "Trust",
    items: [
      { href: "/admin/settings", label: "Settings", icon: Settings },
      { href: "/admin/roles", label: "Roles & Permissions", icon: Shield },
      { href: "/admin/audit", label: "Admin Logs", icon: ClipboardList },
      { href: "/admin/profile", label: "Profile", icon: UserRound },
    ],
  },
];

export function AdminShell({ name, children, permissions, role = "Admin" }: { name: string; children: React.ReactNode; permissions: Permission[]; role?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [waiting, setWaiting] = useState<Record<string, number>>({});
  const [alerts, setAlerts] = useState<{ id: string; title: string; body: string; href: string; createdAt: string }[]>([]);

  useEffect(() => {
    let last = Date.now();
    const mark = () => {
      last = Date.now();
    };
    const events = ["pointerdown", "keydown"] as const;
    events.forEach((event) => window.addEventListener(event, mark));
    const timer = window.setInterval(() => {
      if (Date.now() - last > 30 * 60 * 1000) void logout();
    }, 60_000);
    const loadAlerts = () => {
      void fetch("/api/admin/notifications").then(async (response) => {
        if (!response.ok) return;
        const body = (await response.json()) as { open?: Record<string, number>; notifications?: { id: string; title: string; body: string; href: string; createdAt: string }[] };
        const open = body.open ?? {};
        setUnread(Object.values(open).reduce((sum, count) => sum + count, 0));
        setWaiting(open);
        setAlerts(body.notifications ?? []);
      }).catch(() => undefined);
    };
    loadAlerts();
    window.addEventListener("settlingin-admin-alerts", loadAlerts);
    const notes = window.setInterval(loadAlerts, 15_000);
    return () => {
      events.forEach((event) => window.removeEventListener(event, mark));
      window.removeEventListener("settlingin-admin-alerts", loadAlerts);
      window.clearInterval(timer);
      window.clearInterval(notes);
    };
  }, [router]);

  async function logout() {
    await signOut();
    router.replace("/login");
    router.refresh();
  }

  const nav = (
    <nav aria-label="Admin" className="grid gap-5">
      {groups.map((group) => {
        const items = group.items.filter((item) => canPath(item.href, permissions));
        if (items.length === 0) return null;
        return (
        <div key={group.title}>
          <p className="px-3 text-[11px] font-semibold tracking-wide text-muted uppercase">{group.title}</p>
          <ul className="mt-1 grid gap-0.5">
            {items.map((item) => {
              const active = item.href === "/admin" ? pathname === "/admin" : pathname === item.href || pathname.startsWith(`${item.href}/`);
              const count = waiting[deskKind[item.href] ?? ""] ?? 0;
              return (
                <li key={item.href}>
                  <Link href={item.href} onClick={() => setOpen(false)} className={cn("flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold", active ? "bg-lavender text-primary" : "hover:bg-card")}>
                    <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 flex-1">{item.label}</span>
                    {count > 0 ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">{count > 99 ? "99+" : count}</span> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-dvh bg-background md:grid md:grid-cols-[16.5rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh overflow-y-auto border-r border-border bg-surface px-3 py-5 md:block">
        <p className="px-3 text-lg font-extrabold tracking-[-0.04em] text-primary">{name}</p>
        <p className="px-3 text-xs font-semibold text-muted">{role}</p>
        <div className="mt-6">{nav}</div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-border bg-background/90 px-3 py-3 backdrop-blur md:px-6">
          <button type="button" className="grid h-10 w-10 place-items-center rounded-full border border-border md:hidden" aria-expanded={open} aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen((value) => !value)}>
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
          <form action="/admin/search" className="relative min-w-0 flex-1" role="search">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <label className="sr-only" htmlFor="admin-search">Search the admin</label>
            <input id="admin-search" name="q" placeholder="Search users, bookings, guides" className="min-h-10 w-full rounded-full border border-border bg-surface pr-4 pl-9 text-sm" />
          </form>
          <Link href="/dashboard" className="inline-flex min-h-10 items-center rounded-full border border-border px-3 text-sm font-semibold">
            Member dashboard
          </Link>
          <div className="relative">
            <button type="button" aria-expanded={alertsOpen} className="relative inline-flex min-h-10 items-center gap-2 rounded-full border border-border px-3 text-sm font-semibold" onClick={() => setAlertsOpen((value) => !value)}>
              <Bell className="h-4 w-4" aria-hidden="true" />
              Alerts
              {unread > 0 ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">{unread > 99 ? "99+" : unread}</span> : null}
            </button>
            {alertsOpen ? (
              <div className="absolute right-0 z-40 mt-2 w-80 rounded-3xl border border-border bg-surface p-4 shadow-[0_24px_60px_-36px_rgba(16,35,58,0.45)]">
                <p className="font-semibold">New requests</p>
                <ul className="mt-3 grid max-h-80 gap-3 overflow-y-auto">
                  {alerts.length === 0 ? <li className="text-sm text-muted">Nothing is waiting. New accommodation requests and ride updates appear here.</li> : alerts.map((alert) => (
                    <li key={alert.id}>
                      <Link href={alert.href || "/admin/notifications"} className="block text-sm leading-6" onClick={() => setAlertsOpen(false)}>
                        <span className="font-semibold">{alert.title}</span>
                        {alert.body ? <span className="mt-1 block text-muted">{alert.body}</span> : null}
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link href="/admin/notifications" className="mt-3 inline-flex text-sm font-semibold text-primary" onClick={() => setAlertsOpen(false)}>View all</Link>
              </div>
            ) : null}
          </div>
          <ThemeToggle />
          <button type="button" onClick={() => void logout()} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border px-3 text-sm font-semibold">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Log out</span>
          </button>
        </header>
        {open ? <div className="border-b border-border bg-surface px-3 py-4 md:hidden">{nav}</div> : null}
        <div className="px-4 py-6 md:px-6">{children}</div>
      </div>
    </div>
  );
}

export function AdminGate({ email = "" }: { email?: string }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-5">
      <section className="w-full max-w-md rounded-[1.75rem] border border-border bg-surface p-6">
        <p className="text-sm font-semibold text-primary">SettlingIN</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-[-0.04em]">Admin</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          {email
            ? `${email} is signed in, and this account is not an admin. Sign out, then sign in with insettle7@gmail.com.`
            : "Sign in with insettle7@gmail.com. That account opens the admin dashboard. There is no separate access key."}
        </p>
        <Link href="/login?next=/admin" className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
          Sign in with the admin email
        </Link>
      </section>
    </main>
  );
}
