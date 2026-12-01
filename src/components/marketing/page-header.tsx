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
    <header className="border-b border-border bg-background px-5 pt-16 pb-14 text-center md:px-8 md:pt-24">
      <div className="mx-auto max-w-6xl">
        <p className="text-sm font-semibold text-primary">{eyebrow}</p>
        <h1 className="mx-auto mt-4 max-w-3xl text-5xl font-extrabold tracking-[-0.045em] text-balance uppercase md:text-6xl">{title}</h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-muted">{lead}</p>
        {children}
      </div>
    </header>
  );
}
