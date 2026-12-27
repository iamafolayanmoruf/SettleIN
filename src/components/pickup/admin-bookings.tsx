"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState } from "react";
import { formatPence } from "@/lib/pickup/money";
import { adminPickupStatus, customerPickupStatus } from "@/lib/pickup/status";
import type { PickupAuditEntry, PickupBooking } from "@/lib/pickup/types";

const field = "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm";
const statuses: PickupBooking["status"][] = ["pending_driver", "assignment_pending", "driver_assigned", "preparing", "en_route", "picked_up", "completed", "cancelled"];

type AdminDriver = { partnerId: string; name: string; phone: string; online: boolean };

export function AdminBookings() {
  const client = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [driverQuery, setDriverQuery] = useState("");
  const [minutes, setMinutes] = useState(30);

  const bookingsQuery = useQuery({
    queryKey: ["admin-bookings"],
    queryFn: async () => {
      const response = await fetch("/api/pickup/admin/bookings");
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Bookings could not be loaded.");
      setMinutes(body.assignmentMinutes ?? 30);
      return body as { bookings: PickupBooking[]; drivers: AdminDriver[]; audit: PickupAuditEntry[]; assignmentMinutes: number };
    },
  });

  const save = useMutation({
    mutationFn: async (input: { id?: string; partnerId?: string; status?: PickupBooking["status"]; reason?: string; override?: boolean; assignmentMinutes?: number }) => {
      const response = await fetch("/api/pickup/admin/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Could not update the booking.");
      return body;
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["admin-bookings"] });
      setNotice("Booking updated.");
    },
    onError: (error: Error) => setNotice(error.message),
  });

  const bookings = useMemo(() => bookingsQuery.data?.bookings ?? [], [bookingsQuery.data?.bookings]);
  const drivers = bookingsQuery.data?.drivers ?? [];
  const audit = bookingsQuery.data?.audit ?? [];
  const visible = useMemo(() => {
    return bookings.filter((item) => {
      const haystack = `${item.reference} ${item.passenger.firstName} ${item.passenger.lastName} ${item.flight.airportLabel} ${item.destination.city} ${item.status}`.toLowerCase();
      const matchesQuery = haystack.includes(query.trim().toLowerCase());
      const matchesFilter = filter === "All" || adminPickupStatus(item.status) === filter || (filter === "Unassigned" && (item.status === "pending_driver" || item.status === "assignment_pending"));
      return matchesQuery && matchesFilter;
    });
  }, [bookings, filter, query]);
  const booking = visible.find((item) => item.id === selected) ?? visible[0] ?? bookings.find((item) => item.id === selected) ?? bookings[0];
  const driverMatches = drivers.filter((driver) => `${driver.name} ${driver.phone}`.toLowerCase().includes(driverQuery.trim().toLowerCase()));

  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-5 py-12 lg:grid-cols-[0.9fr_1.1fr]">
      <section>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-3xl font-semibold">Airport bookings</h1>
          <Link href="/admin/pricing" className="text-sm font-semibold text-primary">Pricing</Link>
        </div>
        {bookingsQuery.isError ? <p className="mt-3 text-sm text-danger">{bookingsQuery.error.message}</p> : null}
        {notice ? <p className="mt-3 text-sm font-semibold">{notice}</p> : null}
        <div className="mt-4 grid gap-2">
          <input className={field} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search reference, customer, airport or city" aria-label="Search bookings" />
          <select className={field} value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filter bookings">
            {["All", "Unassigned", "New", "Driver Assigned", "In Progress", "Completed", "Cancelled"].map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
        <ul className="mt-4 grid gap-2">
          {bookingsQuery.isLoading ? <li className="rounded-2xl bg-card p-4 text-sm text-muted">Loading airport requests.</li> : null}
          {!bookingsQuery.isLoading && visible.length === 0 ? <li className="rounded-2xl bg-card p-4 text-sm text-muted">Airport requests appear here as soon as a customer pays.</li> : null}
          {visible.map((item) => {
            const unassigned = item.status === "pending_driver" || item.status === "assignment_pending";
            return (
              <li key={item.id}>
                <button type="button" onClick={() => setSelected(item.id)} className={`w-full rounded-2xl border px-4 py-3 text-left text-sm ${booking?.id === item.id ? "border-primary bg-surface" : unassigned ? "border-amber-400 bg-amber-50" : "border-border"}`}>
                  <span className="font-semibold">{item.reference || "Awaiting payment"}</span>
                  <span className="mt-1 block text-muted">{item.passenger.firstName} {item.passenger.lastName} · {adminPickupStatus(item.status)} · {customerPickupStatus(item.status)}</span>
                  {unassigned ? <span className="mt-1 block text-xs font-semibold text-amber-800">No driver assigned yet</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      {booking ? (
        <section className="rounded-[1.5rem] border border-border bg-surface p-6 text-sm">
          <h2 className="text-xl font-semibold">{booking.reference || "Unpaid booking"}</h2>
          <dl className="mt-4 grid gap-2">
            <Item label="Customer" value={`${booking.passenger.firstName} ${booking.passenger.lastName}`} />
            <Item label="Email" value={booking.passenger.email} />
            <Item label="Phone" value={booking.passenger.phone} />
            <Item label="Country of departure" value={booking.flight.departureCountry} />
            <Item label="Flight" value={`${booking.flight.airline} ${booking.flight.flightNumber}`.trim() || "Not added"} />
            <Item label="Airport" value={booking.flight.airportLabel} />
            <Item label="Arrival" value={`${booking.flight.arrivalDate} ${booking.flight.arrivalTime}`} />
            <Item label="Destination" value={booking.destination.address} />
            <Item label="Vehicle" value={booking.vehicleName} />
            <Item label="Payment" value={booking.paidAt ? `Paid · ${booking.paymentReference} · ${formatPence(booking.totalPence)}` : `Awaiting payment · ${formatPence(booking.totalPence)}`} />
            <Item label="Status" value={`${adminPickupStatus(booking.status)} · ${customerPickupStatus(booking.status)}`} />
            <Item label="Driver" value={booking.driver?.name || booking.assignment?.name || "Waiting for Driver"} />
          </dl>
          <label className="mt-5 grid gap-2 font-medium">
            Assign Driver
            <input className={field} value={driverQuery} onChange={(event) => setDriverQuery(event.target.value)} placeholder="Search active partner drivers" />
            <select className={field} defaultValue="" onChange={(event) => {
              if (!event.target.value) return;
              save.mutate({ id: booking.id, partnerId: event.target.value, override: booking.status === "en_route" || booking.status === "picked_up", reason: "Admin assignment" });
            }}>
              <option value="">Choose a driver</option>
              {driverMatches.map((driver) => (
                <option key={driver.partnerId} value={driver.partnerId}>{driver.name} · {driver.online ? "Online" : "Offline"}</option>
              ))}
            </select>
          </label>
          <label className="mt-4 grid gap-2 font-medium">
            Booking status
            <select className={field} value={booking.status} onChange={(event) => save.mutate({ id: booking.id, status: event.target.value as PickupBooking["status"] })}>
              {(booking.status === "awaiting_payment" ? (["awaiting_payment", ...statuses] as const) : statuses).map((status) => (
                <option key={status} value={status}>{customerPickupStatus(status)}</option>
              ))}
            </select>
          </label>
          <form
            className="mt-5 grid gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              save.mutate({ assignmentMinutes: minutes });
            }}
          >
            <label className="grid gap-2 font-medium">
              Driver assignment response time (minutes)
              <input className={field} type="number" min={5} max={240} value={minutes} onChange={(event) => setMinutes(Number(event.target.value))} />
            </label>
            <button type="submit" className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Save assignment deadline</button>
          </form>
          <section className="mt-6">
            <h3 className="font-semibold">Assignment audit log</h3>
            <ul className="mt-3 grid gap-2">
              {audit.filter((entry) => !booking.reference || entry.bookingId === booking.id || entry.reference === booking.reference).slice(0, 12).map((entry) => (
                <li key={entry.id} className="rounded-xl bg-card px-3 py-2">
                  <span className="font-semibold">{entry.action}</span>
                  <span className="block text-muted">{entry.driverName || "No driver"} · {entry.adminEmail || "System"} · {new Date(entry.createdAt).toLocaleString("en-GB", { timeZone: "Europe/London" })}</span>
                  {entry.reason ? <span className="block">{entry.reason}</span> : null}
                </li>
              ))}
            </ul>
          </section>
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
