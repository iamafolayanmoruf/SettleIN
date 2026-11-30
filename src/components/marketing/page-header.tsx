export function PageHeader({
  eyebrow,
  title,
  lead,
  children,
}: {
  eyebrow: string;
  title: string;
  lead: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="hero-wash border-b border-border px-5 pb-14 pt-32 md:px-8 md:pt-36">
      <div className="mx-auto max-w-6xl">
        <p className="text-sm font-semibold text-primary">{eyebrow}</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-[-0.04em] text-balance md:text-6xl">{title}</h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-muted">{lead}</p>
        {children}
      </div>
    </header>
  );
}
