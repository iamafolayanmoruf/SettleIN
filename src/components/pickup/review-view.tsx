"use client";

import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { loadPickupDraft, type PickupDraft } from "@/lib/pickup/draft";
import { formatMinutes, formatPence } from "@/lib/pickup/money";
import { Button } from "@/components/ui/button";

export function ReviewView() {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [draft, setDraft] = useState<PickupDraft | null | undefined>(undefined);

  useEffect(() => {
    const saved = loadPickupDraft();
    setDraft(saved);
    if (!saved) router.replace("/airport-pickup");
  }, [router]);

  if (!draft) return <p className="px-5 py-16 text-center text-muted">Opening your booking summary…</p>;
  const fare = draft.quote.fares.find((item) => item.vehicleId === draft.vehicleId);
  const addons = draft.quote.addons.filter((addon) => draft.addonIds.includes(addon.id));

  return (
    <motion.div className="mx-auto grid max-w-3xl gap-6 px-5 py-12" initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <header>
        <p className="text-sm font-semibold text-primary">Step 2 of 3</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.04em]">Review your pickup.</h1>
        <p className="mt-3 text-muted">Nothing is booked until payment succeeds. Check the journey, then continue.</p>
      </header>
      <section className="rounded-[1.5rem] border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Journey</h2>
        <dl className="mt-4 grid gap-3 text-sm">
          <Item label="Country of departure" value={draft.departureCountry} />
          <Item label="Arrival airport" value={draft.quote.origin.label} />
          <Item label="Airline" value={draft.airline || "Not added"} />
          <Item label="Flight number" value={draft.flightNumber || "Not added"} />
          <Item label="Arrival date" value={draft.arrivalDate} />
          <Item label="Arrival time" value={draft.arrivalTime} />
          <Item label="Destination" value={draft.quote.destination.address} />
          <Item label="Passengers" value={String(draft.passengers)} />
          <Item label="Luggage" value={`${draft.largeBags} large · ${draft.cabinBags} cabin`} />
          <Item label="Vehicle" value={draft.vehicleName} />
          <Item label="Add-ons" value={addons.length ? addons.map((addon) => addon.name).join(", ") : "None"} />
          <Item label="Estimated distance" value={`${draft.quote.miles.toFixed(1)} miles`} />
          <Item label="Estimated travel time" value={formatMinutes(draft.quote.minutes)} />
        </dl>
      </section>
      <section className="rounded-[1.5rem] border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Fare</h2>
        <dl className="mt-4 grid gap-3 text-sm">
          {fare ? <Item label="Base fare" value={formatPence(fare.basePence)} /> : null}
          {fare ? <Item label="Distance" value={formatPence(fare.distancePence)} /> : null}
          {fare ? <Item label="Time" value={formatPence(fare.timePence)} /> : null}
          {fare ? <Item label="Airport fee" value={formatPence(fare.airportPence)} /> : null}
          {fare?.surchargePence ? <Item label={fare.surchargeLabel || "Surcharge"} value={formatPence(fare.surchargePence)} /> : null}
          {fare?.discountPence ? <Item label={fare.discountLabel || "Discount"} value={`−${formatPence(fare.discountPence)}`} /> : null}
          {addons.map((addon) => (
            <Item key={addon.id} label={addon.name} value={formatPence(addon.pricePence)} />
          ))}
          <Item label="Taxes" value="£0.00" />
        </dl>
        <p className="mt-2 text-xs text-muted">No extra tax is added. The fare below is the amount payable.</p>
        <p className="mt-4 text-2xl font-semibold">Total {formatPence(draft.totalPence)}</p>
        <Button type="button" className="mt-6 w-full" onClick={() => router.push("/airport-pickup/pay")}>
          Proceed to payment
        </Button>
        <Link href="/airport-pickup" className="mt-3 inline-flex text-sm font-semibold text-primary">
          Edit details
        </Link>
      </section>
    </motion.div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}
