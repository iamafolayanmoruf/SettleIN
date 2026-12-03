import type { CategoryId } from "@/lib/knowledge/types";

const tones: Record<CategoryId, string> = {
  "getting-started": "bg-lavender",
  airport: "bg-card",
  accommodation: "bg-lavender",
  jobs: "bg-card",
  banking: "bg-lavender",
  government: "bg-card",
  transport: "bg-lavender",
  healthcare: "bg-card",
  driving: "bg-lavender",
  shopping: "bg-card",
  food: "bg-lavender",
  community: "bg-card",
  utilities: "bg-lavender",
  career: "bg-card",
  assistant: "bg-lavender",
};

export function GuideArt({ category, title, imageUrl }: { category: CategoryId; title: string; imageUrl?: string }) {
  if (imageUrl) {
    return (
      // Staff images are an arbitrary link or a small upload, so they are not run through the image optimiser.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={imageUrl} alt="" className="h-44 w-full rounded-[1.5rem] object-cover sm:h-56" loading="lazy" />
    );
  }
  return (
    <div className={`grid h-44 place-items-center rounded-[1.5rem] sm:h-56 ${tones[category]}`} aria-hidden="true">
      <svg viewBox="0 0 320 140" className="h-28 w-64">
        <rect x="24" y="28" width="180" height="84" rx="18" className="fill-background" />
        <rect x="156" y="18" width="140" height="104" rx="18" className="fill-primary/90" />
        <path d="M48 52h110M48 70h80M176 48h96M176 68h72" className="stroke-border" strokeWidth="6" strokeLinecap="round" />
        <text x="24" y="132" className="fill-muted text-[12px]">{title.slice(0, 28)}</text>
      </svg>
    </div>
  );
}
