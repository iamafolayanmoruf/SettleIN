"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { PricingConfig } from "@/lib/pickup/types";
import { Button } from "@/components/ui/button";

const field = "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm";

export function AdminPricing() {
  const client = useQueryClient();
  const [key, setKey] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/pickup/admin/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: "" }),
    }).then((response) => {
      if (response.ok) setUnlocked(true);
    });
  }, []);

  const pricingQuery = useQuery({
    queryKey: ["pickup-pricing"],
    enabled: unlocked,
    queryFn: async () => {
      const response = await fetch("/api/pickup/admin/pricing");
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Pricing is locked.");
      return body.pricing as PricingConfig;
    },
  });

  const save = useMutation({
    mutationFn: async (pricing: PricingConfig) => {
      const response = await fetch("/api/pickup/admin/pricing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pricing),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Could not save pricing.");
      return body.pricing as PricingConfig;
    },
    onSuccess: (pricing) => {
      client.setQueryData(["pickup-pricing"], pricing);
      setNotice("Pricing saved. New quotes use these rates.");
    },
    onError: (error: Error) => setNotice(error.message),
  });

  async function unlock(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/pickup/admin/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key }),
    });
    if (!response.ok) {
      setNotice("That key did not open the pricing desk.");
      return;
    }
    setUnlocked(true);
    setNotice(null);
  }

  if (!unlocked) {
    return (
      <form onSubmit={unlock} className="mx-auto grid max-w-md gap-4 px-5 py-16">
        <h1 className="text-3xl font-semibold">Pricing desk</h1>
        <label className="grid gap-2 text-sm font-medium">
          Admin key
          <input className={field} type="password" value={key} onChange={(event) => setKey(event.target.value)} />
        </label>
        <Button type="submit">Open pricing</Button>
        {notice ? <p className="text-sm text-danger">{notice}</p> : null}
      </form>
    );
  }

  if (!pricingQuery.data) return <p className="px-5 py-16 text-center text-muted">Loading rates…</p>;

  return <PricingForm initial={pricingQuery.data} pending={save.isPending} notice={notice} onSave={(pricing) => save.mutate(pricing)} />;
}

function PricingForm({
  initial,
  pending,
  notice,
  onSave,
}: {
  initial: PricingConfig;
  pending: boolean;
  notice: string | null;
  onSave: (pricing: PricingConfig) => void;
}) {
  const [pricing, setPricing] = useState(initial);

  function setVehicle(index: number, patch: Partial<PricingConfig["vehicles"][number]>) {
    setPricing((current) => ({
      ...current,
      vehicles: current.vehicles.map((vehicle, vehicleIndex) => (vehicleIndex === index ? { ...vehicle, ...patch } : vehicle)),
    }));
  }

  return (
    <form
      className="mx-auto grid max-w-4xl gap-8 px-5 py-12"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(pricing);
      }}
    >
      <header>
        <h1 className="text-4xl font-extrabold tracking-[-0.04em]">Pickup pricing</h1>
        <p className="mt-2 text-muted">Rates here are what the booking page uses. No code change is required.</p>
      </header>
      <label className="grid max-w-xs gap-2 text-sm font-medium">
        Airport pickup fee (£)
        <input className={field} type="number" min="0" step="0.01" value={penceToPounds(pricing.airportFeePence)} onChange={(event) => setPricing({ ...pricing, airportFeePence: poundsToPence(event.target.value) })} />
      </label>
      <section className="grid gap-4">
        <h2 className="text-xl font-semibold">Vehicles</h2>
        {pricing.vehicles.map((vehicle, index) => (
          <div key={vehicle.id} className="grid gap-3 rounded-2xl border border-border bg-surface p-4 md:grid-cols-4">
            <p className="font-semibold md:col-span-4">{vehicle.name}</p>
            <Pounds label="Base fare" value={vehicle.baseFarePence} onChange={(value) => setVehicle(index, { baseFarePence: value })} />
            <Pounds label="Per mile" value={vehicle.perMilePence} onChange={(value) => setVehicle(index, { perMilePence: value })} />
            <Pounds label="Per minute" value={vehicle.perMinutePence} onChange={(value) => setVehicle(index, { perMinutePence: value })} />
            <label className="grid gap-2 text-sm font-medium">
              Multiplier
              <input className={field} type="number" min="0" step="0.01" value={vehicle.multiplier} onChange={(event) => setVehicle(index, { multiplier: Number(event.target.value) })} />
            </label>
          </div>
        ))}
      </section>
      <section className="grid gap-3">
        <h2 className="text-xl font-semibold">Surcharges</h2>
        <div className="grid gap-3 md:grid-cols-3">
          <label className="grid gap-2 text-sm font-medium">
            Peak morning %
            <input className={field} type="number" value={bpsToPercent(pricing.peakWindows[0]?.surchargeBps ?? 0)} onChange={(event) => patchPeak(0, event.target.value)} />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Peak evening %
            <input className={field} type="number" value={bpsToPercent(pricing.peakWindows[1]?.surchargeBps ?? 0)} onChange={(event) => patchPeak(1, event.target.value)} />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Night %
            <input className={field} type="number" value={bpsToPercent(pricing.night.surchargeBps)} onChange={(event) => setPricing({ ...pricing, night: { ...pricing.night, surchargeBps: percentToBps(event.target.value) } })} />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Holiday %
            <input className={field} type="number" value={bpsToPercent(pricing.holidaySurchargeBps)} onChange={(event) => setPricing({ ...pricing, holidaySurchargeBps: percentToBps(event.target.value) })} />
          </label>
        </div>
        <label className="grid gap-2 text-sm font-medium">
          Holiday dates
          <textarea className={`${field} min-h-24 py-3`} value={pricing.holidays.join("\n")} onChange={(event) => setPricing({ ...pricing, holidays: event.target.value.split("\n") })} />
        </label>
      </section>
      <section className="grid gap-3">
        <h2 className="text-xl font-semibold">Add-ons</h2>
        {pricing.addons.map((addon, index) => (
          <label key={addon.id} className="grid gap-2 text-sm font-medium md:grid-cols-[1fr_8rem] md:items-center">
            {addon.name}
            <input
              className={field}
              type="number"
              min="0"
              step="0.01"
              aria-label={`${addon.name} price`}
              value={penceToPounds(addon.pricePence)}
              onChange={(event) =>
                setPricing({
                  ...pricing,
                  addons: pricing.addons.map((item, itemIndex) => (itemIndex === index ? { ...item, pricePence: poundsToPence(event.target.value) } : item)),
                })
              }
            />
          </label>
        ))}
      </section>
      <section className="grid gap-3">
        <h2 className="text-xl font-semibold">Codes and offers</h2>
        {pricing.discounts.map((discount, index) => (
          <div key={`${discount.code}-${index}`} className="grid gap-2 md:grid-cols-[1fr_8rem_auto] md:items-center">
            <input className={field} aria-label="Discount code" value={discount.code} onChange={(event) => patchDiscount(index, { code: event.target.value })} />
            <input className={field} type="number" aria-label="Percent off" value={discount.percentOff} onChange={(event) => patchDiscount(index, { percentOff: Number(event.target.value) })} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={discount.active} onChange={(event) => patchDiscount(index, { active: event.target.checked })} />
              Active
            </label>
          </div>
        ))}
        {pricing.offers.map((offer, index) => (
          <div key={offer.id} className="grid gap-2 md:grid-cols-[1fr_8rem_auto] md:items-center">
            <input className={field} aria-label="Offer name" value={offer.label} onChange={(event) => patchOffer(index, { label: event.target.value })} />
            <input className={field} type="number" aria-label="Offer percent" value={offer.percentOff} onChange={(event) => patchOffer(index, { percentOff: Number(event.target.value) })} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={offer.active} onChange={(event) => patchOffer(index, { active: event.target.checked })} />
              Active
            </label>
          </div>
        ))}
      </section>
      {notice ? <p className="text-sm text-primary">{notice}</p> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save pricing"}
      </Button>
    </form>
  );

  function patchPeak(index: number, value: string) {
    setPricing((current) => ({
      ...current,
      peakWindows: current.peakWindows.map((window, windowIndex) => (windowIndex === index ? { ...window, surchargeBps: percentToBps(value) } : window)),
    }));
  }

  function patchDiscount(index: number, patch: Partial<PricingConfig["discounts"][number]>) {
    setPricing((current) => ({
      ...current,
      discounts: current.discounts.map((discount, discountIndex) => (discountIndex === index ? { ...discount, ...patch } : discount)),
    }));
  }

  function patchOffer(index: number, patch: Partial<PricingConfig["offers"][number]>) {
    setPricing((current) => ({
      ...current,
      offers: current.offers.map((offer, offerIndex) => (offerIndex === index ? { ...offer, ...patch } : offer)),
    }));
  }
}

function Pounds({ label, value, onChange }: { label: string; value: number; onChange: (pence: number) => void }) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      {label}
      <input className={field} type="number" min="0" step="0.01" value={penceToPounds(value)} onChange={(event) => onChange(poundsToPence(event.target.value))} />
    </label>
  );
}

function penceToPounds(pence: number) {
  return (pence / 100).toFixed(2);
}

function poundsToPence(value: string) {
  return Math.round(Number(value) * 100);
}

function bpsToPercent(bps: number) {
  return bps / 100;
}

function percentToBps(value: string) {
  return Math.round(Number(value) * 100);
}
