"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function FaqAccordion({ items }: { items: { question: string; answer: string }[] }) {
  const [open, setOpen] = useState(0);

  return (
    <div className="divide-y divide-border rounded-[1.75rem] border border-border bg-background">
      {items.map((item, index) => {
        const expanded = open === index;
        return (
          <div key={item.question}>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left md:px-7"
              aria-expanded={expanded}
              onClick={() => setOpen(expanded ? -1 : index)}
            >
              <span className="text-base font-semibold tracking-tight md:text-lg">{item.question}</span>
              <ChevronDown className={cn("h-5 w-5 shrink-0 transition", expanded && "rotate-180")} aria-hidden="true" />
            </button>
            {expanded ? <p className="px-5 pb-5 text-sm leading-7 text-muted md:px-7">{item.answer}</p> : null}
          </div>
        );
      })}
    </div>
  );
}
