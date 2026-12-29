export function VerifiedPartnerBadge({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full bg-zinc-900 px-2 py-0.5 text-[11px] font-semibold text-white ${className}`.trim()}>
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
        <circle cx="8" cy="8" r="7" fill="#fff" />
        <path d="M4.6 8.1 6.9 10.3 11.4 5.7" fill="none" stroke="#18181b" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Verified Partner
    </span>
  );
}
