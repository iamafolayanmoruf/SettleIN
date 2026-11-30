"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";

const weekdays = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function iso(date: Date) {
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function ArrivalCalendar({ value, onChange }: { value: string; onChange: (isoDate: string) => void }) {
  const selected = value ? new Date(`${value}T12:00:00`) : null;
  const [cursor, setCursor] = useState(() => selected ?? new Date());

  const cells = useMemo(() => {
    const first = startOfMonth(cursor);
    const lead = (first.getDay() + 6) % 7;
    const days = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    return { lead, days, year: cursor.getFullYear(), month: cursor.getMonth() };
  }, [cursor]);

  const title = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }).format(cursor);

  return (
    <div className="rounded-[1.5rem] border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-full hover:bg-background"
          aria-label="Previous month"
          onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <p className="text-sm font-semibold" aria-live="polite">
          {title}
        </p>
        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-full hover:bg-background"
          aria-label="Next month"
          onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted">
        {weekdays.map((day) => (
          <div key={day}>{day}</div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1" role="grid" aria-label="Arrival date">
        {Array.from({ length: cells.lead }).map((_, index) => (
          <div key={`empty-${index}`} />
        ))}
        {Array.from({ length: cells.days }).map((_, index) => {
          const day = index + 1;
          const date = new Date(cells.year, cells.month, day, 12);
          const dateIso = iso(date);
          const isSelected = value === dateIso;
          const label = new Intl.DateTimeFormat("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          }).format(date);
          return (
            <button
              key={dateIso}
              type="button"
              aria-pressed={isSelected}
              aria-label={label}
              onClick={() => onChange(dateIso)}
              className={cn(
                "h-10 rounded-full text-sm transition",
                isSelected ? "bg-primary font-semibold text-primary-foreground" : "hover:bg-background",
              )}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
}
