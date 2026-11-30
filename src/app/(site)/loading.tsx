export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl animate-pulse px-5 pb-20 pt-32 md:px-8" aria-busy="true" aria-live="polite">
      <p className="sr-only">Loading</p>
      <div className="h-4 w-28 rounded-full bg-card" />
      <div className="mt-6 h-12 w-2/3 rounded-2xl bg-card" />
      <div className="mt-4 h-4 w-1/2 rounded-full bg-card" />
      <div className="mt-12 grid gap-4 md:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="h-40 rounded-[1.5rem] bg-card" />
        ))}
      </div>
    </div>
  );
}
