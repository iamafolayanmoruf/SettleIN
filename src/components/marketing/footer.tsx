"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { currentAccount } from "@/lib/auth/client";
import type { AccountType } from "@/lib/auth/types";

const columns = [
  {
    title: "Services",
    links: [
      ["/airport-pickup", "Airport Pickup"],
      ["/accommodation", "Accommodation"],
      ["/recruitment", "Job Support"],
      ["/knowledge", "Knowledge Centre"],
      ["/services#assistants", "Personal Assistance"],
    ],
  },
  {
    title: "Company",
    links: [
      ["/about", "About"],
      ["/partner", "Partners"],
      ["/careers", "Careers"],
      ["/contact", "Contact"],
    ],
  },
  {
    title: "Support",
    links: [
      ["/help", "Help Centre"],
      ["/dashboard/assistant", "SettlingAI"],
      ["/help", "FAQs"],
      ["/privacy", "Privacy Policy"],
      ["/terms", "Terms"],
    ],
  },
] as const;

const social = ["Facebook", "Instagram", "LinkedIn", "TikTok", "X", "YouTube"];

export function SiteFooter() {
  const [accountType, setAccountType] = useState<AccountType | null>(null);

  useEffect(() => {
    void currentAccount().then((account) => setAccountType(account?.accountType ?? null));
  }, []);

  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 md:px-8 lg:grid-cols-[1.1fr_2fr]">
        <div>
          <p className="font-heading text-2xl font-extrabold tracking-[-0.04em] text-primary">SettlingIN</p>
          <p className="mt-2 text-sm font-semibold">Settle. Thrive. Belong.</p>
          <p className="mt-3 max-w-xs text-sm leading-6 text-muted">Trusted guidance and checked services for people settling in the United Kingdom.</p>
        </div>
        <div className="grid gap-8 sm:grid-cols-3">
          {columns.map((column) => (
            <div key={column.title}>
              <h2 className="text-sm font-semibold">{column.title}</h2>
              <ul className="mt-3 grid gap-2">
                {column.links.filter(([href]) => accountType !== "individual" || !href.startsWith("/partner")).map(([href, label]) => (
                  <li key={href + label}>
                    <Link href={href} className="text-sm text-muted hover:text-foreground">{label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-6 md:flex-row md:items-center md:justify-between md:px-8">
          <p className="text-sm text-muted">© {new Date().getFullYear()} SettlingIN</p>
          <ul className="flex flex-wrap gap-2" aria-label="Social profiles, coming soon">
            {social.map((name) => (
              <li key={name}>
                <span className="inline-flex min-h-9 items-center rounded-full border border-border px-3 text-xs font-semibold text-muted">{name}</span>
              </li>
            ))}
          </ul>
          <p className="text-sm font-semibold">Your UK Journey Starts Here.</p>
        </div>
      </div>
    </footer>
  );
}
