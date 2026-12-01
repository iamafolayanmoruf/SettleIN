import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("inline-flex items-center gap-2.5 font-heading font-semibold tracking-tight", className)}>
      <span className="grid h-9 w-9 place-items-center rounded-2xl bg-primary text-primary-foreground">
        <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden="true">
          <path
            d="M7 22.5V14.2L16 7.5l9 6.7v8.3a2 2 0 0 1-2 2h-3.2v-6.2h-7.6V24.5H9a2 2 0 0 1-2-2Z"
            fill="currentColor"
          />
          <circle cx="23.2" cy="8.2" r="2.1" className="fill-accent" />
        </svg>
      </span>
      <span className="text-lg text-foreground">
        Settling<span className="text-primary">IN</span>
      </span>
    </Link>
  );
}
