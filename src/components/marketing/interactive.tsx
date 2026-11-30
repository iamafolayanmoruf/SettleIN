"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { screens, stats, stories } from "@/content/site";

export function TestimonialCarousel() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const story = stories[index];

  useEffect(() => {
    if (paused) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) return;
    const id = window.setInterval(() => setIndex((value) => (value + 1) % stories.length), 7000);
    return () => window.clearInterval(id);
  }, [paused]);

  return (
    <div
      className="rounded-[1.75rem] border border-border bg-card p-6 md:p-10"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <p className="text-sm font-semibold text-primary">Stories</p>
      <blockquote className="mt-4 text-2xl font-medium leading-snug tracking-tight md:text-3xl" aria-live="polite">
        “{story.quote}”
      </blockquote>
      <div className="mt-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
            {story.name.slice(0, 1)}
          </span>
          <div>
            <p className="font-semibold">{story.name}</p>
            <p className="text-sm text-muted">
              {story.role} · {story.city}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Previous story"
            className="grid h-11 w-11 place-items-center rounded-full border border-border"
            onClick={() => setIndex((value) => (value - 1 + stories.length) % stories.length)}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next story"
            className="grid h-11 w-11 place-items-center rounded-full border border-border"
            onClick={() => setIndex((value) => (value + 1) % stories.length)}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

function useCount(target: number, active: boolean) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setValue(target);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 1100);
      setValue(Math.round(target * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, target]);
  return value;
}

function Stat({ value, suffix, label, active }: { value: number; suffix: string; label: string; active: boolean }) {
  const count = useCount(value, active);
  return (
    <div>
      <p className="text-4xl font-semibold tracking-tight text-white md:text-5xl">
        {count.toLocaleString("en-GB")}
        {suffix}
      </p>
      <p className="mt-2 text-sm text-slate-300">{label}</p>
    </div>
  );
}

export function StatBand() {
  const [active, setActive] = useState(false);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setActive(true);
      },
      { threshold: 0.4 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <section ref={ref} className="bg-ink px-5 py-16 text-white md:px-8 md:py-20">
      <div className="mx-auto grid max-w-6xl gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Stat key={stat.label} {...stat} active={active} />
        ))}
      </div>
    </section>
  );
}

export function PhonePreview() {
  const [index, setIndex] = useState(0);
  const left = screens[index];
  const right = screens[(index + 1) % screens.length];
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {screens.map((screen, screenIndex) => (
          <button
            key={screen.id}
            type="button"
            onClick={() => setIndex(screenIndex)}
            className={`rounded-full px-4 py-2 text-sm font-medium transition ${
              screenIndex === index ? "bg-primary text-primary-foreground" : "bg-card text-foreground"
            }`}
            aria-pressed={screenIndex === index}
          >
            {screen.title}
          </button>
        ))}
      </div>
      <div className="mt-8 flex items-end justify-center gap-6">
        <Phone screen={left} />
        <Phone screen={right} className="hidden translate-y-8 md:block" />
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <span className="inline-flex min-h-12 items-center rounded-2xl bg-ink px-4 text-sm font-semibold text-white">
          Coming soon on the App Store
        </span>
        <span className="inline-flex min-h-12 items-center rounded-2xl border border-border bg-card px-4 text-sm font-semibold">
          Coming soon on Google Play
        </span>
      </div>
    </div>
  );
}

function Phone({
  screen,
  className = "",
}: {
  screen: (typeof screens)[number];
  className?: string;
}) {
  return (
    <div className={`w-[250px] rounded-[2rem] border border-slate-700 bg-ink p-2 shadow-2xl ${className}`}>
      <div className="overflow-hidden rounded-[1.55rem] bg-background text-foreground">
        <div className="mx-auto mt-2 h-5 w-24 rounded-full bg-ink" />
        <div className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">{screen.title}</p>
          <ul className="mt-4 grid gap-2">
            {screen.lines.map((line) => (
              <li key={line} className="rounded-2xl bg-card px-3 py-3 text-sm">
                {line}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
