"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FieldLabel, textFieldClass } from "@/components/auth/fields";
import { Button } from "@/components/ui/button";
import { formatPounds } from "@/lib/assistance/catalog";
import type { AssistantCard } from "@/lib/assistance/store";

const placeholder = "Please describe exactly what you need help with. For example: booking appointments, completing forms, shopping assistance, document organisation, attending appointments with you, or any other personal assistance you require.";

export function AssistanceRequestForm() {
  const router = useRouter();
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [phone, setPhone] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [assistants, setAssistants] = useState<AssistantCard[] | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");

  function complete() {
    return city.trim().length >= 2 && address.trim().length >= 5 && /^\d{4}-\d{2}-\d{2}$/.test(preferredDate) && phone.replace(/\D/g, "").length >= 7 && taskDescription.trim().length >= 10;
  }

  async function findAssistants(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setConfirmation("");
    if (!complete()) {
      setError("Complete every field before finding a Personal Assistant.");
      return;
    }
    setPending(true);
    const response = await fetch("/api/assistance/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ city, date: preferredDate }),
    });
    const body = (await response.json().catch(() => null)) as { assistants?: AssistantCard[]; message?: string } | null;
    setPending(false);
    if (response.status === 401) {
      setError("Sign in to find a Personal Assistant.");
      return;
    }
    if (!response.ok) {
      setError(body?.message || "The search could not be completed.");
      return;
    }
    setAssistants(body?.assistants ?? []);
  }

  async function book(assistantId: string) {
    setPending(true);
    setError("");
    const response = await fetch("/api/assistance/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ city, address, preferredDate, phone, taskDescription, assistantId, source: "search" }),
    });
    const body = (await response.json().catch(() => null)) as { id?: string; priced?: boolean; message?: string } | null;
    setPending(false);
    if (!response.ok || !body?.id) {
      setError(body?.message || "The booking could not be saved.");
      return;
    }
    router.push(body.priced ? `/assistance/pay/${body.id}` : `/assistance/bookings/${body.id}`);
  }

  async function requestAssistant() {
    setPending(true);
    setError("");
    const response = await fetch("/api/assistance/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ city, address, preferredDate, phone, taskDescription, source: "request" }),
    });
    const body = (await response.json().catch(() => null)) as { id?: string; message?: string } | null;
    setPending(false);
    if (!response.ok || !body?.id) {
      setError(body?.message || "The request could not be saved.");
      return;
    }
    setConfirmation("Your request has been received successfully. Our team is now searching for a suitable Personal Assistant in your area. You'll receive a notification once we've found one.");
  }

  return (
    <div className="mx-auto grid w-full min-w-0 max-w-3xl gap-8 px-5 py-12 md:px-8">
      <form onSubmit={findAssistants} className="grid gap-5 rounded-[1.75rem] border border-border bg-surface p-6 sm:p-8">
        <h2 className="text-xl font-semibold">Personal Assistant Request</h2>
        <div>
          <FieldLabel htmlFor="assistance-city">City</FieldLabel>
          <input id="assistance-city" value={city} onChange={(event) => setCity(event.target.value)} className={textFieldClass("idle")} required minLength={2} />
        </div>
        <div>
          <FieldLabel htmlFor="assistance-address">Full Address</FieldLabel>
          <input id="assistance-address" value={address} onChange={(event) => setAddress(event.target.value)} className={textFieldClass("idle")} required minLength={5} />
        </div>
        <div>
          <FieldLabel htmlFor="assistance-date">Preferred Date</FieldLabel>
          <input id="assistance-date" type="date" value={preferredDate} onChange={(event) => setPreferredDate(event.target.value)} className={textFieldClass("idle")} required />
        </div>
        <div>
          <FieldLabel htmlFor="assistance-phone">Phone Number</FieldLabel>
          <input id="assistance-phone" value={phone} onChange={(event) => setPhone(event.target.value)} className={textFieldClass("idle")} required />
        </div>
        <div>
          <FieldLabel htmlFor="assistance-task">Task Description</FieldLabel>
          <textarea id="assistance-task" value={taskDescription} onChange={(event) => setTaskDescription(event.target.value)} rows={6} placeholder={placeholder} className={`${textFieldClass("idle")} py-3`} required minLength={10} />
        </div>
        {error ? <p className="text-sm text-danger">{error} {error.startsWith("Sign in") ? <Link href="/login?next=/assistance" className="font-semibold text-primary">Sign in</Link> : null}</p> : null}
        <Button type="submit" disabled={pending || !complete()}>{pending ? "Searching…" : "Find Personal Assistant"}</Button>
      </form>

      {assistants && assistants.length > 0 ? (
        <section className="grid gap-4">
          <h2 className="text-xl font-semibold">Personal Assistants in {city}</h2>
          {assistants.map((assistant) => (
            <article key={assistant.id} className="grid gap-3 rounded-[1.5rem] border border-border bg-surface p-5 sm:grid-cols-[4.5rem_1fr]">
              {assistant.photoUrl ? <img src={assistant.photoUrl} alt="" className="h-16 w-16 rounded-2xl object-cover" /> : <span className="grid h-16 w-16 place-items-center rounded-2xl bg-lavender text-sm font-semibold text-primary">{assistant.name.slice(0, 1)}</span>}
              <div className="grid gap-1 text-sm">
                <p className="text-lg font-semibold">{assistant.name} {assistant.verified ? <span className="text-sm font-semibold text-primary">Verified</span> : null}</p>
                <p>Rating {assistant.rating ? assistant.rating.toFixed(1) : "New"} · {assistant.reviewCount} reviews</p>
                <p>{assistant.years} years of experience</p>
                <p>{assistant.hourlyPence ? `${formatPounds(assistant.hourlyPence)} per hour` : "Price confirmed before payment"}</p>
                <p>Availability: {assistant.availability}</p>
                <Button type="button" disabled={pending} onClick={() => void book(assistant.id)}>Book Now</Button>
              </div>
            </article>
          ))}
        </section>
      ) : null}

      {assistants && assistants.length === 0 ? (
        <section className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-6">
          <p className="text-sm leading-6">We couldn&apos;t find a Personal Assistant in your area at the moment. Don&apos;t worry—our team can help. Submit a request and we&apos;ll source a trusted Personal Assistant for you.</p>
          <Button type="button" disabled={pending} onClick={() => void requestAssistant()}>Request Personal Assistant</Button>
        </section>
      ) : null}

      {confirmation ? <p className="rounded-2xl bg-primary/10 px-4 py-3 text-sm leading-6">{confirmation}</p> : null}
      <Link href="/assistance/bookings" className="text-sm font-semibold text-primary">My Personal Assistant bookings</Link>
    </div>
  );
}
