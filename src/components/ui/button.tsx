import { cva, type VariantProps } from "class-variance-authority";
import Link from "next/link";
import { cn } from "@/lib/utils";

const buttonStyles = cva(
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold transition duration-200 hover:brightness-95 active:brightness-90 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground",
        secondary: "bg-lavender text-primary hover:bg-card",
        accent: "bg-accent text-accent-foreground hover:brightness-110",
        ghost: "text-foreground hover:bg-card",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);

type Props = VariantProps<typeof buttonStyles> & {
  className?: string;
  children: React.ReactNode;
};

export function ButtonLink({
  href,
  variant,
  className,
  children,
}: Props & { href: string }) {
  return (
    <Link href={href} className={cn(buttonStyles({ variant }), className)}>
      {children}
    </Link>
  );
}

export function Button({
  variant,
  className,
  ...props
}: Props & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={cn(buttonStyles({ variant }), className)} {...props} />;
}
