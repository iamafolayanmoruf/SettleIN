"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cleaningTypes, durations, formatPounds, propertyTypes, roomCounts, sortOptions } from "@/lib/cleaning/catalog";
import type { CleaningCard } from "@/lib/cleaning/store";

const field = "min-h-12 w-full min-w-0 rounded-2xl border border-border bg-background px-4 font-normal";
const areaClass = "w-full min-w-0 rounded-2xl border border-border bg-background px-4 py-3 font-normal";

const empty = {
  houseNumber: "",
  street: "",
  flatNumber: "",
  area: "",
  city: "",
  county: "",
  postcode: "",
  propertyType: "",
  bedrooms: "",
  bathrooms: "",
  cleaningType: "",
  preferredDate: "",
  preferredTime: "",
  durationHours: 2,
  instructions: "",
};

export function CleaningBookingForm() {
  const router = useRouter();
  const [form, setForm] = useState(empty);
  const [sort, setSort] = useState("distance");
  const [cleaners, setCleaners] = useState<CleaningCard[] | null>(null);
  const [profile, setProfile] = useState<(CleaningCard & { bio?: string }) | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function set<K extends keyof typeof empty>(key: K, value: (typeof empty)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function findCleaners(event?: React.FormEvent) {
    event?.preventDefault();
    setError("");
    setPending(true);
    const response = await fetch("/api/cleaning/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ city: form.city, area: form.area, postcode: form.postcode, date: form.preferredDate, sort }),
    });
    const body = (await response.json()) as { cleaners?: CleaningCard[]; message?: string };
    setPending(false);
    if (response.status === 401) {
      router.push("/login?next=/cleaning");
      return;
    }
    if (!response.ok) {
      setError(body.message || "Cleaners could not be searched.");
      return;
    }
    setCleaners(body.cleaners ?? []);
    setRequesting(false);
  }

  async function book(cleanerId: string) {
    setPending(true);
    setError("");
    const response = await fetch("/api/cleaning/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, source: "search", cleanerId }),
    });
    const body = (await response.json()) as { booking?: { id: string; status: string }; message?: string };
    setPending(false);
    if (response.status === 401) {
      router.push("/login?next=/cleaning");
      return;
    }
    if (!response.ok || !body.booking) {
      setError(body.message || "The booking could not be saved.");
      return;
    }
    router.push(body.booking.status === "awaiting_payment" ? `/cleaning/pay/${body.booking.id}` : `/cleaning/bookings/${body.booking.id}`);
  }

  async function submitRequest(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    const response = await fetch("/api/cleaning/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, source: "request" }),
    });
    const body = (await response.json()) as { booking?: { id: string }; message?: string };
    setPending(false);
    if (response.status === 401) {
      router.push("/login?next=/cleaning");
      return;
    }
    if (!response.ok || !body.booking) {
      setError(body.message || "The cleaner request could not be saved.");
      return;
    }
    router.push(`/cleaning/bookings/${body.booking.id}?received=1`);
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-5 px-5 py-10 md:px-8">
      <p className="text-sm"><Link href="/cleaning/bookings" className="font-semibold text-primary">My Cleaning Bookings</Link></p>
      <form className="grid gap-5" onSubmit={(event) => void findCleaners(event)}>
        <section className="grid gap-3 rounded-[1.5rem] border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold">Step 1 – Service Address</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-semibold">House Number<input className={field} value={form.houseNumber} onChange={(event) => set("houseNumber", event.target.value)} required /></label>
            <label className="grid gap-1 text-sm font-semibold">Street Address<input className={field} value={form.street} onChange={(event) => set("street", event.target.value)} required /></label>
            <label className="grid gap-1 text-sm font-semibold">Apartment/Flat Number (Optional)<input className={field} value={form.flatNumber} onChange={(event) => set("flatNumber", event.target.value)} /></label>
            <label className="grid gap-1 text-sm font-semibold">Area<input className={field} value={form.area} onChange={(event) => set("area", event.target.value)} required /></label>
            <label className="grid gap-1 text-sm font-semibold">City<input className={field} value={form.city} onChange={(event) => set("city", event.target.value)} required /></label>
            <label className="grid gap-1 text-sm font-semibold">County (Optional)<input className={field} value={form.county} onChange={(event) => set("county", event.target.value)} /></label>
            <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Postcode<input className={field} value={form.postcode} onChange={(event) => set("postcode", event.target.value)} required /></label>
          </div>
        </section>
        <section className="grid gap-3 rounded-[1.5rem] border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold">Step 2 – Property Information</h2>
          <label className="grid gap-1 text-sm font-semibold">Property Type
            <select className={field} value={form.propertyType} onChange={(event) => set("propertyType", event.target.value)} required>
              <option value="">Choose a property type</option>
              {propertyTypes.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-semibold">Number of Bedrooms
              <select className={field} value={form.bedrooms} onChange={(event) => set("bedrooms", event.target.value)} required>
                <option value="">Choose</option>
                {roomCounts.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold">Number of Bathrooms
              <select className={field} value={form.bathrooms} onChange={(event) => set("bathrooms", event.target.value)} required>
                <option value="">Choose</option>
                {roomCounts.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
          </div>
          <label className="grid gap-1 text-sm font-semibold">Cleaning Type
            <select className={field} value={form.cleaningType} onChange={(event) => set("cleaningType", event.target.value)} required>
              <option value="">Choose a cleaning type</option>
              {cleaningTypes.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-semibold">Preferred Cleaning Date<input className={field} type="date" value={form.preferredDate} onChange={(event) => set("preferredDate", event.target.value)} required /></label>
            <label className="grid gap-1 text-sm font-semibold">Preferred Time<input className={field} type="time" value={form.preferredTime} onChange={(event) => set("preferredTime", event.target.value)} required /></label>
          </div>
          <label className="grid gap-1 text-sm font-semibold">Estimated Cleaning Duration
            <select className={field} value={form.durationHours} onChange={(event) => set("durationHours", Number(event.target.value))}>
              {durations.map((item) => <option key={item.hours} value={item.hours}>{item.label}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">Additional Instructions
            <textarea className={areaClass} rows={4} value={form.instructions} onChange={(event) => set("instructions", event.target.value)} placeholder="Pets in the property, parking instructions, access codes, areas requiring extra attention" />
          </label>
        </section>
        <section className="grid gap-3 rounded-[1.5rem] border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold">Step 3 – Search for Nearby Cleaners</h2>
          <label className="grid gap-1 text-sm font-semibold">Sort by
            <select className={field} value={sort} onChange={(event) => setSort(event.target.value)}>
              {sortOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <Button type="submit" disabled={pending}>{pending ? "Searching…" : "Find Cleaners"}</Button>
        </section>
      </form>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {cleaners && cleaners.length > 0 ? (
        <section className="grid gap-4">
          <h2 className="text-lg font-semibold">Available cleaners</h2>
          {cleaners.map((cleaner) => (
            <article key={cleaner.id} className="grid gap-3 rounded-[1.5rem] border border-border bg-surface p-5">
              <div className="flex items-start gap-3">
                <span className="grid h-14 w-14 place-items-center overflow-hidden rounded-full bg-lavender text-sm font-semibold">{cleaner.photoUrl ? <img src={cleaner.photoUrl} alt="" className="h-full w-full object-cover" /> : cleaner.name.slice(0, 2)}</span>
                <div>
                  <h3 className="font-semibold">{cleaner.businessName || cleaner.name}</h3>
                  <p className="text-sm text-muted">{cleaner.verified ? "Verified" : "Registered"} · {cleaner.rating ? `${cleaner.rating.toFixed(1)} stars` : "No reviews yet"} · {cleaner.reviewCount} reviews · {cleaner.years} years</p>
                </div>
              </div>
              <p className="text-sm">Services: {cleaner.services.join(", ") || "Home cleaning"}</p>
              <p className="text-sm">Areas covered: {cleaner.areas.join(", ") || form.city}</p>
              <p className="text-sm">Price per hour: {cleaner.hourlyPence ? formatPounds(cleaner.hourlyPence) : "Price confirmed before payment"}</p>
              <p className="text-sm">Earliest availability: {cleaner.earliest}</p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="secondary" onClick={() => setProfile(cleaner)}>View Profile</Button>
                <Button type="button" disabled={pending} onClick={() => void book(cleaner.id)}>Book Cleaner</Button>
              </div>
            </article>
          ))}
        </section>
      ) : null}
      {cleaners && cleaners.length === 0 && !requesting ? (
        <section className="rounded-[1.5rem] border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold">We couldn&apos;t find a cleaner in your area just yet.</h2>
          <p className="mt-2 text-sm leading-6 text-muted">Don&apos;t worry! Our team can help.</p>
          <p className="mt-1 text-sm leading-6 text-muted">Click the button below and we&apos;ll personally source a trusted cleaner for you.</p>
          <Button type="button" className="mt-4" onClick={() => setRequesting(true)}>Request a Cleaner</Button>
        </section>
      ) : null}
      {requesting ? (
        <form className="grid gap-3 rounded-[1.5rem] border border-border bg-surface p-5" onSubmit={(event) => void submitRequest(event)}>
          <h2 className="text-lg font-semibold">Cleaner Request</h2>
          <p className="text-sm text-muted">{form.houseNumber} {form.street}, {form.city}, {form.postcode}</p>
          <label className="grid gap-1 text-sm font-semibold">Preferred Date<input className={field} type="date" value={form.preferredDate} onChange={(event) => set("preferredDate", event.target.value)} required /></label>
          <label className="grid gap-1 text-sm font-semibold">Preferred Time<input className={field} type="time" value={form.preferredTime} onChange={(event) => set("preferredTime", event.target.value)} required /></label>
          <label className="grid gap-1 text-sm font-semibold">Cleaning Type
            <select className={field} value={form.cleaningType} onChange={(event) => set("cleaningType", event.target.value)} required>
              {cleaningTypes.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">Estimated Hours
            <select className={field} value={form.durationHours} onChange={(event) => set("durationHours", Number(event.target.value))}>
              {durations.map((item) => <option key={item.hours} value={item.hours}>{item.label}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">Additional Notes<textarea className={areaClass} rows={3} value={form.instructions} onChange={(event) => set("instructions", event.target.value)} /></label>
          <Button type="submit" disabled={pending}>{pending ? "Sending…" : "Submit Cleaner Request"}</Button>
        </form>
      ) : null}
      {profile ? (
        <section className="rounded-[1.5rem] border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold">{profile.businessName || profile.name}</h2>
          <p className="mt-2 text-sm leading-6 text-muted">{profile.verified ? "Verified cleaner" : "Registered cleaner"} · {profile.years} years of experience</p>
          <p className="mt-2 text-sm">Areas covered: {profile.areas.join(", ")}</p>
          <p className="mt-2 text-sm">Price per hour: {profile.hourlyPence ? formatPounds(profile.hourlyPence) : "Price confirmed before payment"}</p>
          <Button type="button" className="mt-4" variant="secondary" onClick={() => setProfile(null)}>Close profile</Button>
        </section>
      ) : null}
    </div>
  );
}
