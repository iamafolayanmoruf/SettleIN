"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { formatPence } from "@/lib/pickup/money";
import type { DriverProfile, PickupBooking } from "@/lib/pickup/types";

const field = "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm";
const statuses: PickupBooking["status"][] = ["pending_driver", "driver_assigned", "en_route", "picked_up", "completed", "cancelled"];
const labels: Record<string, string> = {
  awaiting_payment: "Awaiting payment",
  pending_driver: "Pending Driver Assignment",
  driver_assigned: "Driver Assigned",
  en_route: "Driver En Route",
  picked_up: "Passenger Picked Up",
  completed: "Trip Completed",
  cancelled: "Cancelled",
};

export function AdminBookings() {
  const client = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const bookingsQuery = useQuery({
    queryKey: ["admin-bookings"],
    queryFn: async () => {
      const response = await fetch("/api/pickup/admin/bookings");
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Bookings could not be loaded.");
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
        {bookingsQuery.isError ? <p className="mt-3 text-sm text-danger">{bookingsQuery.error.message}</p> : null}
        {notice ? <p className="mt-3 text-sm font-semibold">{notice}</p> : null}
        <ul className="mt-4 grid gap-2">
          {bookingsQuery.isLoading ? <li className="rounded-2xl bg-card p-4 text-sm text-muted">Loading airport requests.</li> : null}
          {!bookingsQuery.isLoading && bookings.length === 0 ? <li className="rounded-2xl bg-card p-4 text-sm text-muted">Airport requests appear here as soon as a customer sends one.</li> : null}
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
            <Item label="Payment" value={booking.paidAt ? `Paid · ${booking.paymentReference} · ${formatPence(booking.totalPence)}` : `Awaiting payment · ${formatPence(booking.totalPence)}`} />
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
              {(booking.status === "awaiting_payment" ? (["awaiting_payment", ...statuses] as const) : statuses).map((status) => (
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
