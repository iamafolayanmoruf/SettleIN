import {
  BadgeCheck,
  Briefcase,
  BusFront,
  Calculator,
  Car,
  FileText,
  Handshake,
  HeartPulse,
  House,
  IdCard,
  Landmark,
  Plane,
  Plug,
  ShoppingBasket,
  Sparkles,
  TrendingUp,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";

const icons: Record<string, LucideIcon> = {
  "airport-pickup": Plane,
  accommodation: House,
  jobs: Briefcase,
  cv: FileText,
  banking: Landmark,
  "ni-number": IdCard,
  tax: Calculator,
  healthcare: HeartPulse,
  transport: BusFront,
  restaurants: UtensilsCrossed,
  groceries: ShoppingBasket,
  driving: Car,
  community: Users,
  "ai-assistant": Sparkles,
  assistants: Handshake,
  utilities: Plug,
  career: TrendingUp,
};

export function ServiceIcon({ slug, className }: { slug: string; className?: string }) {
  const Icon = icons[slug] ?? BadgeCheck;
  return <Icon className={className} aria-hidden="true" />;
}
