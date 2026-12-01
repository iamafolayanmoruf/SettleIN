"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";

const more = [
  { href: "/services", label: "Services" },
  { href: "/about", label: "About" },
  { href: "/blog", label: "Blog" },
  { href: "/contact", label: "Contact" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const partners = pathname.startsWith("/partner");
  const [promo, setPromo] = useState(true);
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 bg-background">
      {promo ? (
        <div className="relative bg-card px-10 py-2.5 text-center text-sm text-foreground">
          <p>
            The mobile apps are on the way. Start your settlement plan on the web.{" "}
            <Link href="/get-started" className="font-semibold underline underline-offset-2">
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
          <LogoMark />
          <div className="hidden items-center gap-1 sm:flex" role="navigation" aria-label="Audience">
            <Link
              href="/"
              aria-current={partners ? undefined : "page"}
              className={cn(
                "rounded-xl px-4 py-2 text-sm font-semibold",
                partners ? "text-foreground" : "bg-[#e6e2da] text-foreground",
              )}
            >
              Personal
            </Link>
            <Link
              href="/partner"
              aria-current={partners ? "page" : undefined}
              className={cn(
                "rounded-xl px-4 py-2 text-sm font-semibold",
                partners ? "bg-[#e6e2da] text-foreground" : "text-foreground",
              )}
            >
              Partners
            </Link>
          </div>
        </div>

        <div className="hidden items-center gap-2 md:flex">
          <Link href="/help" className="rounded-xl bg-[#e6e2da] px-4 py-2 text-sm font-semibold">
            Help
          </Link>
          <Link href="/login" className="px-3 py-2 text-sm font-semibold">
            Sign in
          </Link>
          <Link href="/get-started" className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">
            Join SettlingIN
          </Link>
        </div>

        <button
          type="button"
          className="grid h-11 w-11 place-items-center rounded-xl bg-[#e6e2da] md:hidden"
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
            <Link href="/" className="rounded-xl bg-[#e6e2da] px-4 py-3 font-semibold" onClick={() => setOpen(false)}>
              Personal
            </Link>
            <Link href="/partner" className="rounded-xl px-4 py-3 font-semibold" onClick={() => setOpen(false)}>
              Partners
            </Link>
            {more.map((item) => (
              <Link key={item.href} href={item.href} className="rounded-xl px-4 py-3 font-semibold" onClick={() => setOpen(false)}>
                {item.label}
              </Link>
            ))}
            <Link href="/help" className="rounded-xl px-4 py-3 font-semibold" onClick={() => setOpen(false)}>
              Help
            </Link>
            <Link href="/login" className="rounded-xl px-4 py-3 font-semibold" onClick={() => setOpen(false)}>
              Sign in
            </Link>
            <Link href="/get-started" className="rounded-xl bg-primary px-4 py-3 text-center font-semibold text-primary-foreground" onClick={() => setOpen(false)}>
              Join SettlingIN
            </Link>
          </div>
        </nav>
      ) : null}
    </header>
  );
}

function LogoMark() {
  return (
    <Link href="/" className="font-heading text-[1.45rem] leading-none font-extrabold tracking-[-0.05em] text-primary">
      SettlingIN
    </Link>
  );
}
