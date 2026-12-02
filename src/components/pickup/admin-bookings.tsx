"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import { formatPence } from "@/lib/pickup/money";
import type { DriverProfile, PickupBooking } from "@/lib/pickup/types";
import { Button } from "@/components/ui/button";

const field = "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm";
const statuses: PickupBooking["status"][] = ["pending_driver", "driver_assigned", "en_route", "picked_up", "completed", "cancelled"];
const labels: Record<string, string> = {
  pending_driver: "Pending Driver Assignment",
  driver_assigned: "Driver Assigned",
  en_route: "Driver En Route",
  picked_up: "Passenger Picked Up",
  completed: "Trip Completed",
  cancelled: "Cancelled",
};

export function AdminBookings() {
  const client = useQueryClient();
  const [key, setKey] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/pickup/admin/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: "" }) }).then((response) => {
      if (response.ok) setUnlocked(true);
    });
  }, []);

  const bookingsQuery = useQuery({
    queryKey: ["admin-bookings"],
    enabled: unlocked,
    queryFn: async () => {
      const response = await fetch("/api/pickup/admin/bookings");
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Bookings are locked.");
      return body as { bookings: PickupBooking[]; drivers: DriverProfile[] };
    },
  });

  const save = useMutation({
    mutationFn: async (input: { id: string; driverName?: string; status?: PickupBooking["status"] }) => {
      const response = await fetch("/api/pickup/admin/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Could not update the booking.");
      return body.booking as PickupBooking;
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["admin-bookings"] });
      setNotice("Booking updated.");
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
      setNotice("That key did not open the bookings desk.");
      return;
    }
    setUnlocked(true);
    setNotice(null);
  }

  if (!unlocked) {
    return (
      <form onSubmit={unlock} className="mx-auto grid max-w-md gap-4 px-5 py-16">
        <h1 className="text-3xl font-semibold">Bookings desk</h1>
        <label className="grid gap-2 text-sm font-medium">
          Admin key
          <input className={field} type="password" value={key} onChange={(event) => setKey(event.target.value)} />
        </label>
        <Button type="submit">Open bookings</Button>
        {notice ? <p className="text-sm text-danger">{notice}</p> : null}
      </form>
    );
  }

  const bookings = bookingsQuery.data?.bookings ?? [];
  const drivers = bookingsQuery.data?.drivers ?? [];
  const booking = bookings.find((item) => item.id === selected) ?? bookings[0];

  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-5 py-12 lg:grid-cols-[0.9fr_1.1fr]">
      <section>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-3xl font-semibold">Airport bookings</h1>
          <Link href="/admin/pricing" className="text-sm font-semibold text-primary">Pricing</Link>
        </div>
        {notice ? <p className="mt-3 text-sm font-semibold">{notice}</p> : null}
        <ul className="mt-4 grid gap-2">
          {bookings.length === 0 ? <li className="rounded-2xl bg-card p-4 text-sm text-muted">Paid bookings will appear here.</li> : null}
          {bookings.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => setSelected(item.id)} className={`w-full rounded-2xl border px-4 py-3 text-left text-sm ${booking?.id === item.id ? "border-primary bg-surface" : "border-border"}`}>
                <span className="font-semibold">{item.reference}</span>
                <span className="mt-1 block text-muted">{item.passenger.firstName} {item.passenger.lastName} · {labels[item.status]}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      {booking ? (
        <section className="rounded-[1.5rem] border border-border bg-surface p-6 text-sm">
          <h2 className="text-xl font-semibold">{booking.reference}</h2>
          <dl className="mt-4 grid gap-2">
            <Item label="Customer" value={`${booking.passenger.firstName} ${booking.passenger.lastName}`} />
            <Item label="Email" value={booking.passenger.email} />
            <Item label="Phone" value={booking.passenger.phone} />
            <Item label="Country of departure" value={booking.flight.departureCountry} />
            <Item label="Flight" value={`${booking.flight.airline} ${booking.flight.flightNumber}`.trim() || "Not added"} />
            <Item label="Airport" value={booking.flight.airportLabel} />
            <Item label="Arrival" value={`${booking.flight.arrivalDate} ${booking.flight.arrivalTime}`} />
            <Item label="Destination" value={booking.destination.address} />
            <Item label="Payment" value={`Paid · ${booking.paymentReference} · ${formatPence(booking.totalPence)}`} />
            <Item label="Booking reference" value={booking.reference} />
            <Item label="Status" value={labels[booking.status] || booking.status} />
          </dl>
          <label className="mt-5 grid gap-2 font-medium">
            Assign a verified driver
            <select className={field} value={booking.driver?.name || ""} onChange={(event) => save.mutate({ id: booking.id, driverName: event.target.value })}>
              <option value="">Choose a driver</option>
              {drivers.map((driver) => (
                <option key={driver.name} value={driver.name}>{driver.name} · {driver.registration}</option>
              ))}
            </select>
          </label>
          <label className="mt-4 grid gap-2 font-medium">
            Booking status
            <select className={field} value={booking.status} onChange={(event) => save.mutate({ id: booking.id, status: event.target.value as PickupBooking["status"] })}>
              {statuses.map((status) => (
                <option key={status} value={status}>{labels[status]}</option>
              ))}
            </select>
          </label>
        </section>
      ) : null}
    </div>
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
