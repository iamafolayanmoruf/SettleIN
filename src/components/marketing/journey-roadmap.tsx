"use client";

import { useState } from "react";
import { journey } from "@/content/site";
import { cn } from "@/lib/utils";

export function JourneyRoadmap() {
  const [active, setActive] = useState(0);
  const stage = journey[active];

  return (
    <div>
      <ol className="grid gap-3 md:grid-cols-5">
        {journey.map((item, index) => {
          const selected = index === active;
          return (
            <li key={item.title}>
              <button
                type="button"
                onMouseEnter={() => setActive(index)}
                onFocus={() => setActive(index)}
                aria-pressed={selected}
                className={cn(
                  "h-full w-full rounded-[1.5rem] border bg-background p-4 text-left transition duration-200",
                  selected ? "border-primary shadow-[0_16px_40px_-28px_var(--primary)]" : "border-border hover:-translate-y-0.5",
                )}
              >
                <span className="text-xs font-semibold text-primary">0{index + 1}</span>
                <p className="mt-3 text-base font-semibold tracking-tight">{item.title}</p>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="mt-4 rounded-[1.75rem] border border-border bg-background p-6 md:p-8" aria-live="polite">
        <p className="text-sm font-semibold text-primary">{stage.title}</p>
        <p className="mt-3 max-w-3xl text-lg leading-8">{stage.body}</p>
      </div>
    </div>
  );
}
