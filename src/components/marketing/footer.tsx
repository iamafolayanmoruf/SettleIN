"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { currentAccount } from "@/lib/auth/client";
import type { AccountType } from "@/lib/auth/types";
import { Logo } from "./logo";

const columns = [
  {
    title: "Company",
    links: [
      ["/about", "About"],
      ["/partner/join", "Become a partner"],
      ["/contact", "Contact"],
      ["/careers", "Careers"],
      ["/blog", "Blog"],
    ],
  },
  {
    title: "Resources",
    links: [
      ["/features", "Features"],
      ["/services", "Services"],
      ["/#journey", "Journey timeline"],
      ["/resources", "Resources"],
      ["/knowledge", "Knowledge Centre"],
      ["/help", "Help centre"],
    ],
  },
  {
    title: "Support",
    links: [
      ["/help", "FAQs"],
      ["/contact", "Talk to us"],
      ["/get-started", "Get started"],
      ["/create-account", "Create account"],
      ["/login", "Login"],
    ],
  },
  {
    title: "Legal",
    links: [
      ["/privacy", "Privacy policy"],
      ["/terms", "Terms"],
    ],
  },
] as const;

export function SiteFooter() {
  const [accountType, setAccountType] = useState<AccountType | null>(null);

  useEffect(() => {
    void currentAccount().then((account) => setAccountType(account?.accountType ?? null));
  }, []);

  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:px-8 lg:grid-cols-[1.3fr_2fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-6 text-muted">
            Trusted guidance and verified services for people settling in the United Kingdom. We are not a law firm, a bank, or a government body.
          </p>
          <div className="mt-6 flex gap-2" aria-label="Social profiles open at launch">
            {["LinkedIn", "Instagram", "X"].map((name) => (
              <span
                key={name}
                className="rounded-full border border-border px-3 py-1 text-xs font-medium text-muted"
              >
                {name}
              </span>
            ))}
          </div>
        </div>
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {columns.map((column) => (
            <div key={column.title}>
              <h2 className="text-sm font-semibold">{column.title}</h2>
              <ul className="mt-3 grid gap-2">
                {column.links.filter(([href]) => visibleLink(href, accountType)).map(([href, label]) => (
                  <li key={href + label}>
                    <Link href={href} className="text-sm text-muted hover:text-foreground">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-5 pb-10 md:px-8">
        <p className="text-sm text-muted">© {new Date().getFullYear()} SettlingIN. All rights reserved.</p>
      </div>
    </footer>
  );
}

function visibleLink(href: string, accountType: AccountType | null) {
  if (accountType === "individual" && href.startsWith("/partner")) return false;
  if (accountType === "partner" && (href.startsWith("/partner/join") || href === "/get-started" || href === "/create-account")) return false;
  return true;
}
