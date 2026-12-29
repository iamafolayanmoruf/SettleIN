import { VerifiedPartnerBadge } from "@/components/partner/verified-badge";
import type { DriverProfile } from "@/lib/pickup/types";

export function DriverCard({ driver }: { driver: DriverProfile }) {
  const make = driver.make || "";
  const model = driver.vehicleModel || driver.model;
  return (
    <section className="rounded-[1.5rem] border border-border bg-surface p-5">
      <p className="text-sm font-semibold text-primary">Your driver has been assigned</p>
      <div className="mt-4 flex items-center gap-4">
        {driver.photoUrl ? <img src={driver.photoUrl} alt="" className="h-16 w-16 rounded-full object-cover" /> : <span className="grid h-16 w-16 place-items-center rounded-full bg-card text-lg font-semibold">{driver.initials}</span>}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-semibold">{driver.name}</h2>
            {driver.verified ? <VerifiedPartnerBadge /> : null}
          </div>
          <p className="text-sm text-muted">Rating {driver.rating.toFixed(1)}</p>
          {driver.company ? <p className="text-sm text-muted">{driver.company}</p> : null}
          {driver.phone ? <a href={`tel:${driver.phone}`} className="mt-1 inline-flex text-sm font-semibold text-primary">Call {driver.phone}</a> : <p className="mt-1 text-sm text-muted">No phone number yet</p>}
          {driver.email ? <p className="mt-1 text-sm">{driver.email}</p> : null}
        </div>
      </div>
      <dl className="mt-4 grid gap-1 text-sm">
        <div className="flex justify-between gap-3"><dt className="text-muted">Vehicle Make</dt><dd className="font-medium">{make || "Not added yet"}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-muted">Vehicle Model</dt><dd className="font-medium">{model || "Not added yet"}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-muted">Vehicle Colour</dt><dd className="font-medium">{driver.colour || "Not added yet"}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-muted">Vehicle Registration Number</dt><dd className="font-medium">{driver.registration || "Not added yet"}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-muted">Driver Phone Number</dt><dd className="font-medium">{driver.phone || "Not added yet"}</dd></div>
      </dl>
      <div className="mt-4 flex items-center gap-3 rounded-2xl bg-card p-3">
        {driver.carPhotoUrl ? <img src={driver.carPhotoUrl} alt="" className="h-16 w-24 rounded-xl object-cover" /> : <span className="grid h-16 w-24 place-items-center rounded-xl bg-background text-xs text-muted">Car</span>}
        <div>
          <p className="text-sm font-semibold">{[driver.colour, make, model].filter(Boolean).join(" · ") || "Car details not added yet"}</p>
          <p className="text-sm text-muted">{driver.registration || "Plate number not added yet"}</p>
        </div>
      </div>
    </section>
  );
}
