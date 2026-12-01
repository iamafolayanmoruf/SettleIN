import { Check } from "lucide-react";
import { Logo } from "@/components/marketing/logo";
import { ThemeToggle } from "@/components/marketing/theme";
import { WelcomeArtwork } from "./artwork";

const points = [
  "Trusted by newcomers across the UK",
  "Secure & encrypted platform",
  "Personalized relocation guidance",
];

export function AuthShell({
  children,
  title = "Welcome to SettlingIN",
  lead = "Create your free account and begin your journey to settling comfortably in the United Kingdom.",
}: {
  children: React.ReactNode;
  title?: string;
  lead?: string;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="sticky top-0 hidden h-dvh flex-col justify-between overflow-hidden bg-lavender px-12 py-10 lg:flex">
        <Logo />
        <div>
          <WelcomeArtwork />
          <h1 className="mt-8 max-w-md text-4xl font-semibold tracking-[-0.04em] text-balance">{title}</h1>
          <p className="mt-4 max-w-md text-lg leading-8 text-muted">{lead}</p>
          <ul className="mt-8 grid gap-3">
            {points.map((point) => (
              <li key={point} className="flex items-center gap-3 text-sm font-medium">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-accent text-accent-foreground">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-muted">A calmer first month in the United Kingdom.</p>
      </aside>
      <section className="flex min-h-dvh flex-col bg-background px-5 py-6 md:px-10">
        <div className="flex items-center justify-between lg:justify-end">
          <div className="lg:hidden">
            <Logo />
          </div>
          <ThemeToggle />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
          <div className="mb-6 lg:hidden">
            <h1 className="text-3xl font-semibold tracking-[-0.04em]">{title}</h1>
            <p className="mt-2 text-sm leading-6 text-muted">{lead}</p>
          </div>
          {children}
        </div>
      </section>
    </div>
  );
}
