export default function AdminLoading() {
  return (
    <div className="grid gap-6" aria-busy="true" aria-label="Loading the admin page">
      <div className="h-10 w-48 animate-pulse rounded-2xl bg-card" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="h-24 animate-pulse rounded-[1.35rem] bg-card" />
        ))}
      </div>
    </div>
  );
}
