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
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  MessageSquare,
  Plane,
  Search,
  Settings,
  Shield,
  Sparkles,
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

const groups: { title: string; items: { href: string; label: string; icon: LucideIcon }[] }[] = [
  { title: "Platform", items: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard }] },
  {
    title: "People",
    items: [
      { href: "/admin/users", label: "Users", icon: Users },
      { href: "/admin/partners", label: "Partners", icon: UserRound },
      { href: "/admin/verification", label: "Partner verification", icon: Shield },
    ],
  },
  {
    title: "Operations",
    items: [
      { href: "/admin/bookings", label: "Bookings", icon: ClipboardList },
      { href: "/admin/accommodation", label: "Accommodation requests", icon: House },
      { href: "/admin/jobs", label: "Job requests", icon: Briefcase },
      { href: "/admin/pickups", label: "Airport pickup requests", icon: Plane },
      { href: "/admin/driving", label: "Driving lessons", icon: Car },
      { href: "/admin/assistance", label: "Personal assistance", icon: HandHelping },
      { href: "/admin/services", label: "Services", icon: Sparkles },
    ],
  },
  {
    title: "Content",
    items: [
      { href: "/admin/guides", label: "Guides", icon: BookOpen },
      { href: "/admin/assistant", label: "SettlingAI", icon: Sparkles },
      { href: "/admin/messages", label: "Messages", icon: MessageSquare },
      { href: "/admin/notifications", label: "Notifications", icon: Bell },
      { href: "/admin/reviews", label: "Reviews", icon: Star },
    ],
  },
  {
    title: "Finance",
    items: [
      { href: "/admin/payments", label: "Payments", icon: Wallet },
      { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
      { href: "/admin/reports", label: "Reports", icon: FileText },
    ],
  },
  {
    title: "Trust",
    items: [
      { href: "/admin/support", label: "Support", icon: LifeBuoy },
      { href: "/admin/settings", label: "Settings", icon: Settings },
      { href: "/admin/audit", label: "Audit logs", icon: ClipboardList },
      { href: "/admin/profile", label: "Profile", icon: UserRound },
    ],
  },
];

export function AdminShell({ name, children, permissions, role = "Admin" }: { name: string; children: React.ReactNode; permissions: Permission[]; role?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);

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
    const refresh = window.setInterval(() => router.refresh(), 4000);
    const notes = window.setInterval(() => {
      void fetch("/api/admin/desk").then(async (response) => {
        if (!response.ok) return;
        const body = await response.json();
        const items = body.desk?.notifications ?? [];
        setUnread(items.filter((item: { read?: boolean }) => !item.read).length);
      }).catch(() => undefined);
    }, 20_000);
    return () => {
      events.forEach((event) => window.removeEventListener(event, mark));
      window.clearInterval(timer);
      window.clearInterval(refresh);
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
              return (
                <li key={item.href}>
                  <Link href={item.href} onClick={() => setOpen(false)} className={cn("flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold", active ? "bg-lavender text-primary" : "hover:bg-card")}>
                    <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {item.label}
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
          <Link href="/admin/notifications" className="inline-flex min-h-10 items-center rounded-full border border-border px-3 text-sm font-semibold">
            Alerts{unread ? ` ${unread}` : ""}
          </Link>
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

export function AdminGate() {
  const router = useRouter();
  const [key, setKey] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    const response = await fetch("/api/pickup/admin/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key }),
    });
    setPending(false);
    if (!response.ok) {
      setError("That admin key does not match.");
      return;
    }
    router.refresh();
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-background px-5">
      <form onSubmit={onSubmit} className="w-full max-w-md rounded-[1.75rem] border border-border bg-surface p-6">
        <p className="text-sm font-semibold text-primary">SettlingIN</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-[-0.04em]">Admin</h1>
        <p className="mt-2 text-sm leading-6 text-muted">Enter the admin access key. Sign in with the SettlingIN admin email as well, or customer requests stay hidden.</p>
        <label className="mt-5 block text-sm font-semibold" htmlFor="admin-key">Access key</label>
        <input id="admin-key" type="password" value={key} onChange={(event) => setKey(event.target.value)} autoComplete="current-password" className="mt-2 min-h-12 w-full rounded-2xl border border-border bg-background px-4" />
        {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
        <button type="submit" disabled={pending} className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
          {pending ? "Checking" : "Open the dashboard"}
        </button>
        <Link href="/login?next=/admin" className="mt-4 block text-center text-sm font-semibold text-primary">Sign in with the admin email</Link>
      </form>
    </main>
  );
}
