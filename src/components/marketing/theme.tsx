"use client";

import { ThemeProvider, useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
      {children}
    </ThemeProvider>
  );
}

function paintTheme(next: "light" | "dark") {
  document.documentElement.classList.toggle("dark", next === "dark");
  document.documentElement.style.colorScheme = next;
}

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === "dark";

  return (
    <button
      type="button"
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => {
        const next = dark ? "light" : "dark";
        setTheme(next);
        paintTheme(next);
      }}
      className="grid h-11 w-11 place-items-center rounded-full border border-border bg-background/80 text-foreground transition hover:-translate-y-0.5"
    >
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

export function AppearanceChoice() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const active = mounted && theme === "dark" ? "dark" : "light";

  function choose(next: "light" | "dark") {
    setTheme(next);
    paintTheme(next);
  }

  return (
    <div className="flex gap-2">
      <button type="button" aria-pressed={active === "light"} onClick={() => choose("light")} className={`h-10 rounded-full px-4 text-sm font-semibold ${active === "light" ? "bg-primary text-primary-foreground" : "border border-border bg-background"}`}>White</button>
      <button type="button" aria-pressed={active === "dark"} onClick={() => choose("dark")} className={`h-10 rounded-full px-4 text-sm font-semibold ${active === "dark" ? "bg-primary text-primary-foreground" : "border border-border bg-background"}`}>Dark</button>
    </div>
  );
}
