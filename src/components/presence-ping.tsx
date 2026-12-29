"use client";

import { useEffect } from "react";

export function PresencePing() {
  useEffect(() => {
    let stopped = false;
    const ping = () => {
      if (stopped || document.visibilityState === "hidden") return;
      void fetch("/api/presence", { method: "POST" }).catch(() => undefined);
    };
    ping();
    const timer = window.setInterval(ping, 60_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") ping();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", ping);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", ping);
    };
  }, []);
  return null;
}
