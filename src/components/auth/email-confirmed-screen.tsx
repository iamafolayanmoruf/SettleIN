"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { storedReturnPath } from "@/lib/auth/client";
import { safeReturnPath } from "@/lib/auth/return-path";
import { EmailConfirmed } from "./email-confirmed";

export function EmailConfirmedScreen() {
  const search = useSearchParams();
  const queryNext = safeReturnPath(search.get("next"));
  const [next, setNext] = useState(queryNext ?? "/dashboard");

  useEffect(() => {
    const stored = storedReturnPath();
    if (stored && (!queryNext || queryNext === "/dashboard" || queryNext === "/get-started")) setNext(stored);
  }, [queryNext]);

  return <EmailConfirmed next={next} />;
}
