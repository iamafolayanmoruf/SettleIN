"use client";

import { useSearchParams } from "next/navigation";
import { EmailConfirmed } from "./email-confirmed";

const allowed = new Set(["/dashboard", "/get-started"]);

export function EmailConfirmedScreen() {
  const search = useSearchParams();
  const next = search.get("next");
  return <EmailConfirmed next={next && allowed.has(next) ? next : "/dashboard"} />;
}
