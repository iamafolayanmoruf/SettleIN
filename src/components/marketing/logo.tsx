import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("font-heading leading-none text-primary", className)}>
      <span className="block text-[1.35rem] font-extrabold tracking-[-0.04em]">SettlingIN</span>
    </Link>
  );
}
