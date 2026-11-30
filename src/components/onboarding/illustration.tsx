export function ArrivalIllustration() {
  return (
    <div className="mx-auto w-full max-w-sm" aria-hidden="true">
      <svg viewBox="0 0 420 260" className="h-auto w-full">
        <rect x="0" y="0" width="420" height="260" rx="32" className="fill-card" />
        <circle cx="318" cy="64" r="28" className="fill-warning" opacity="0.9" />
        <path d="M40 188h340" className="stroke-border" strokeWidth="2" />
        <path d="M48 188c28-52 70-78 118-78 34 0 52 16 78 16 40 0 62-34 110-34" className="stroke-primary" fill="none" strokeWidth="3" strokeLinecap="round" />
        <circle cx="300" cy="96" r="6" className="fill-accent" />
        <rect x="168" y="132" width="92" height="56" rx="16" className="fill-primary" />
        <path d="M176 150h28M176 164h18" className="stroke-primary-foreground" strokeWidth="3" strokeLinecap="round" />
        <circle cx="132" cy="156" r="16" className="fill-foreground" />
        <path d="M118 188c6-22 16-32 30-32h22c8 18 8 32 4 32" className="fill-foreground" />
        <rect x="108" y="176" width="22" height="16" rx="4" className="fill-accent" />
        <path d="M70 78l18 6-18 6 4-6z" className="fill-primary" />
      </svg>
    </div>
  );
}
