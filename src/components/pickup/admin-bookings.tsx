"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plane } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { AdminPickupDriver } from "@/lib/pickup/admin-driver-types";
import { airportById } from "@/lib/pickup/airports";
import { formatPence } from "@/lib/pickup/money";
import type { PickupAuditEntry, PickupBooking } from "@/lib/pickup/types";
import { VerifiedPartnerBadge } from "@/components/partner/verified-badge";

const field = "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm";

type Badge = "Waiting for Driver" | "Driver Assigned" | "Trip In Progress" | "Completed" | "Cancelled";

function badgeFor(status: PickupBooking["status"]): Badge {
  if (status === "cancelled") return "Cancelled";
  if (status === "completed") return "Completed";
  if (status === "en_route" || status === "picked_up") return "Trip In Progress";
  if (status === "driver_assigned" || status === "preparing") return "Driver Assigned";
  return "Waiting for Driver";
}

const badgeClass: Record<Badge, string> = {
  "Waiting for Driver": "bg-amber-100 text-amber-950",
  "Driver Assigned": "bg-emerald-100 text-emerald-950",
  "Trip In Progress": "bg-sky-100 text-sky-950",
  Completed: "bg-zinc-900 text-white",
  Cancelled: "bg-red-100 text-red-900",
};

const badgeDot: Record<Badge, string> = {
  "Waiting for Driver": "bg-amber-400",
  "Driver Assigned": "bg-emerald-500",
  "Trip In Progress": "bg-sky-500",
  Completed: "bg-zinc-900",
  Cancelled: "bg-red-600",
};

function paymentLabel(booking: PickupBooking) {
  return booking.paidAt ? "Paid" : "Awaiting payment";
}

function milesBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function driverDistance(driver: AdminPickupDriver, booking: PickupBooking) {
  if (driver.lat == null || driver.lng == null) return null;
  const airport = airportById(booking.flight.airportId);
  const lat = airport?.lat ?? booking.quote.origin.lat;
  const lng = airport?.lng ?? booking.quote.origin.lng;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return milesBetween({ lat: driver.lat, lng: driver.lng }, { lat, lng });
}

export function AdminBookings() {
  const client = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [openId, setOpenId] = useState<string | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [driverQuery, setDriverQuery] = useState("");
  const [driverFilter, setDriverFilter] = useState("All");
  const [pendingDriver, setPendingDriver] = useState<AdminPickupDriver | null>(null);
  const [showLog, setShowLog] = useState(false);
  const [minutes, setMinutes] = useState(30);
  const [driverStatusFilter, setDriverStatusFilter] = useState("All");

  const bookingsQuery = useQuery({
    queryKey: ["admin-bookings"],
    queryFn: async () => {
      const response = await fetch("/api/pickup/admin/bookings");
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Bookings could not be loaded.");
      setMinutes(body.assignmentMinutes ?? 30);
      return body as { bookings: PickupBooking[]; drivers: AdminPickupDriver[]; audit: PickupAuditEntry[]; assignmentMinutes: number };
    },
  });

  const save = useMutation({
    mutationFn: async (input: { id?: string; partnerId?: string; action?: "cancel" | "complete"; reason?: string; override?: boolean; assignmentMinutes?: number }) => {
      const response = await fetch("/api/pickup/admin/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Could not update the booking.");
      return body as { booking?: PickupBooking; sms?: { sent: boolean; reason: string } };
    },
    onSuccess: (body) => {
      void client.invalidateQueries({ queryKey: ["admin-bookings"] });
      setPendingDriver(null);
      setAssignOpen(false);
      if (body.booking?.status === "assignment_pending") {
        setNotice(`${body.booking.assignment?.name || "The driver"} has been asked to accept or decline this booking.`);
      } else if (body.booking?.status === "cancelled") setNotice("Booking cancelled.");
      else if (body.booking?.status === "completed") setNotice("Booking marked as completed.");
      else setNotice("Booking updated.");
    },
    onError: (error: Error) => setNotice(error.message),
  });

  const bookings = useMemo(() => bookingsQuery.data?.bookings ?? [], [bookingsQuery.data?.bookings]);
  const drivers = useMemo(() => bookingsQuery.data?.drivers ?? [], [bookingsQuery.data?.drivers]);
  const audit = bookingsQuery.data?.audit ?? [];
  const visible = useMemo(() => {
    return bookings.filter((item) => {
      const haystack = `${item.reference} ${item.passenger.firstName} ${item.passenger.lastName} ${item.flight.airportLabel} ${item.destination.city} ${item.status}`.toLowerCase();
      const badge = badgeFor(item.status);
      return haystack.includes(query.trim().toLowerCase()) && (filter === "All" || badge === filter);
    });
  }, [bookings, filter, query]);
  const booking = bookings.find((item) => item.id === openId) ?? null;
  const fare = booking?.quote.fares.find((item) => item.vehicleId === booking.vehicleId);
  const assignedId = booking?.driver?.partnerId || booking?.assignment?.partnerId || "";
  const assignedDriver = drivers.find((item) => item.partnerId === assignedId) ?? null;
  const locationReady = drivers.some((driver) => driver.lat != null && driver.lng != null);

  const driverMatches = useMemo(() => {
    if (!booking) return [];
    const needle = driverQuery.trim().toLowerCase();
    const filtered = drivers.filter((driver) => {
      const haystack = `${driver.name} ${driver.partnerId} ${driver.city} ${driver.registration} ${driver.model} ${driver.vehicleLabel}`.toLowerCase();
      if (needle && !haystack.includes(needle)) return false;
      if (driverFilter === "Available" || driverFilter === "Busy" || driverFilter === "Offline") return driver.status === driverFilter;
      if (driverFilter === "Small Vehicle") return driver.vehicleSize === "small";
      if (driverFilter === "Large Vehicle") return driver.vehicleSize === "large";
      if (driverFilter === "XL") return driver.vehicleSize === "xl";
      if (driverFilter === "XXL") return driver.vehicleSize === "xxl";
      if (driverFilter === "Verified Drivers") return driver.verified;
      if (driverFilter === "Unverified Drivers") return !driver.verified;
      return true;
    });
    if (driverFilter === "Highest Rated") return [...filtered].sort((a, b) => b.rating - a.rating);
    if (driverFilter === "Nearest to Airport") {
      return [...filtered].sort((a, b) => (driverDistance(a, booking) ?? Number.POSITIVE_INFINITY) - (driverDistance(b, booking) ?? Number.POSITIVE_INFINITY));
    }
    return filtered;
  }, [booking, driverFilter, driverQuery, drivers]);

  async function payFriday() {
    const response = await fetch("/api/admin/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "pay_friday" }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setNotice(body?.message || (response.ok ? "Friday payouts sent." : "Friday payouts could not be sent."));
  }

  return (
    <div className="grid min-w-0 gap-5 overflow-x-hidden">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold tracking-[0.14em] text-muted">OPERATIONS</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-[-0.04em]">Airport Pickup</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Open a booking to see the full journey, assign a driver, and follow the trip from one place.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/pricing" className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm font-semibold">Pricing</Link>
          <button type="button" className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => void payFriday()}>Send Friday payouts</button>
        </div>
      </header>

      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_14rem]">
        <input className={field} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search reference, customer, airport or city" aria-label="Search bookings" />
        <select className={field} value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filter bookings">
          {["All", "Waiting for Driver", "Driver Assigned", "Trip In Progress", "Completed", "Cancelled"].map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>
      {bookingsQuery.isError ? <p className="text-sm text-danger">{bookingsQuery.error.message}</p> : null}
      {notice ? <p className="text-sm font-semibold">{notice}</p> : null}

      {bookingsQuery.isLoading ? <p className="rounded-2xl bg-card p-4 text-sm text-muted">Loading airport bookings.</p> : null}
      {!bookingsQuery.isLoading && visible.length === 0 ? (
        <div className="grid justify-items-center rounded-[14px] border border-dashed border-border bg-surface px-6 py-14 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-lavender text-primary">
            <Plane className="h-7 w-7" aria-hidden="true" />
          </span>
          <p className="mt-4 text-lg font-semibold">No Airport Pickup requests found.</p>
          <button type="button" className="mt-4 min-h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground" onClick={() => void bookingsQuery.refetch()}>
            Refresh
          </button>
        </div>
      ) : null}
      <ul className="grid min-w-0 grid-cols-1 items-stretch gap-[22px] min-[768px]:grid-cols-2 min-[992px]:grid-cols-3 min-[1200px]:grid-cols-4">
        {visible.map((item) => {
          const badge = badgeFor(item.status);
          return (
            <li key={item.id} className="flex h-full min-h-[220px] min-w-0 flex-col rounded-[14px] border border-border bg-surface p-4 shadow-[0_10px_28px_-18px_rgba(16,35,58,0.45)]">
              <p className="break-words text-sm font-semibold tracking-[-0.02em]">{item.reference || "Awaiting payment"}</p>
              <span className={`mt-1.5 inline-flex w-fit max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${badgeClass[badge]}`}>
                <span className={`h-2 w-2 shrink-0 rounded-full ${badgeDot[badge]}`} aria-hidden="true" />
                <span className="min-w-0">{badge}</span>
              </span>
              <p className="mt-1.5 break-words text-[15px] font-semibold leading-5">{item.passenger.firstName} {item.passenger.lastName}</p>
              <dl className="mt-1.5 grid min-h-0 gap-0.5 text-[13px] leading-5">
                <CardItem label="Arrival Airport" value={item.flight.airportLabel} />
                <CardItem label="Destination City" value={item.destination.city || "City not added"} />
                <CardItem label="Pickup Date" value={item.flight.arrivalDate} />
                <CardItem label="Pickup Time" value={item.flight.arrivalTime} />
                <CardItem label="Vehicle Type" value={item.vehicleName} />
                <CardItem label="Payment Status" value={paymentLabel(item)} />
              </dl>
              <button type="button" className="mt-auto min-h-9 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => { setOpenId(item.id); setShowLog(false); setNotice(null); }}>
                View Details
              </button>
            </li>
          );
        })}
      </ul>

      <section className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Partner drivers</h2>
            <p className="text-sm text-muted">Grant or remove the Verified Partner badge after the required checks are approved.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {["All", "Verified Drivers", "Unverified Drivers"].map((item) => (
              <button key={item} type="button" onClick={() => setDriverStatusFilter(item)} className={`min-h-9 rounded-full px-3 text-xs font-semibold ${driverStatusFilter === item ? "bg-primary text-primary-foreground" : "bg-card"}`}>{item}</button>
            ))}
          </div>
        </div>
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {drivers.filter((driver) => driverStatusFilter === "All" || (driverStatusFilter === "Verified Drivers" ? driver.verified : !driver.verified)).map((driver) => (
            <li key={driver.partnerId} className="rounded-2xl border border-border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold">{driver.name}</p>
                {driver.verified ? <VerifiedPartnerBadge /> : <span className="rounded-full bg-card px-2 py-0.5 text-xs font-semibold text-muted">Unverified</span>}
              </div>
              <p className="mt-1 text-sm text-muted">{driver.verified ? `Verified ${driver.verifiedAt ? new Date(driver.verifiedAt).toLocaleDateString("en-GB", { timeZone: "Europe/London" }) : ""}${driver.verifiedBy ? ` by ${driver.verifiedBy}` : ""}` : "Not verified"}</p>
              <button
                type="button"
                className="mt-3 min-h-10 rounded-full border border-border px-3 text-xs font-semibold"
                onClick={() => {
                  void fetch("/api/admin/partner-verification", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ partnerId: driver.partnerId, verified: !driver.verified }),
                  }).then(async (response) => {
                    const body = await response.json().catch(() => null) as { message?: string } | null;
                    if (!response.ok) setNotice(body?.message || "Verification could not be updated.");
                    else {
                      setNotice(driver.verified ? "Verified Partner badge removed." : "Verified Partner badge granted.");
                      void bookingsQuery.refetch();
                    }
                  });
                }}
              >
                {driver.verified ? "Remove verification" : "Verify driver"}
              </button>
            </li>
          ))}
        </ul>
        {drivers.length === 0 ? <p className="mt-3 text-sm text-muted">No approved partner drivers are listed yet.</p> : null}
      </section>

      <details className="rounded-2xl border border-border bg-surface px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold">Driver response time</summary>
        <form
          className="mt-3 flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate({ assignmentMinutes: minutes });
          }}
        >
          <label className="grid gap-1 text-sm font-medium">
            Minutes
            <input className={`${field} w-28`} type="number" min={5} max={240} value={minutes} onChange={(event) => setMinutes(Number(event.target.value))} />
          </label>
          <button type="submit" className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Save</button>
        </form>
      </details>

      {booking ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#102443]/40" role="dialog" aria-modal="true" aria-labelledby="booking-details-title">
          <button type="button" className="hidden flex-1 md:block" aria-label="Close booking details" onClick={() => setOpenId(null)} />
          <section className="flex h-full w-full flex-col overflow-y-auto bg-surface md:max-w-3xl md:border-l md:border-border">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-border bg-surface px-5 py-4">
              <div>
                <p className="text-xs font-semibold text-muted">{booking.reference}</p>
                <h2 id="booking-details-title" className="text-2xl font-semibold tracking-[-0.03em]">{booking.passenger.firstName} {booking.passenger.lastName}</h2>
                <span className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-semibold ${badgeClass[badgeFor(booking.status)]}`}>{badgeFor(booking.status)}</span>
              </div>
              <button type="button" className="min-h-10 rounded-full border border-border px-3 text-sm font-semibold" onClick={() => setOpenId(null)}>Close</button>
            </div>

            <div className="grid gap-5 px-5 py-5" id="admin-pickup-receipt">
              <DetailBlock title="Customer Information">
                <Item label="Full Name" value={`${booking.passenger.firstName} ${booking.passenger.lastName}`} />
                <Item label="Email Address" value={booking.passenger.email} />
                <Item label="Phone Number" value={booking.passenger.phone || "Not added"} />
                <Item label="Country Travelling From" value={booking.flight.departureCountry || "Not added"} />
              </DetailBlock>
              <DetailBlock title="Journey Details">
                <Item label="Arrival Airport" value={booking.flight.airportLabel} />
                <Item label="Pickup Date" value={booking.flight.arrivalDate} />
                <Item label="Pickup Time" value={booking.flight.arrivalTime} />
                <Item label="Destination Address" value={booking.destination.address || booking.destination.label} />
                <Item label="Postcode" value={booking.destination.postcode || "Not added"} />
                <Item label="Vehicle Category" value={booking.vehicleName} />
              </DetailBlock>
              <DetailBlock title="Pricing">
                <Item label="Base fare" value={fare ? formatPence(fare.basePence) : "—"} />
                <Item label="Distance" value={fare ? formatPence(fare.distancePence) : "—"} />
                <Item label="Time" value={fare ? formatPence(fare.timePence) : "—"} />
                <Item label="Airport fee" value={fare ? formatPence(fare.airportPence) : "—"} />
                {fare?.surchargePence ? <Item label={fare.surchargeLabel || "Surcharge"} value={formatPence(fare.surchargePence)} /> : null}
                {fare?.discountPence ? <Item label={fare.discountLabel || "Discount"} value={`-${formatPence(fare.discountPence)}`} /> : null}
                <Item label="Payment Status" value={paymentLabel(booking)} />
                <Item label="Payment Reference" value={booking.paymentReference || "Not paid"} />
                <Item label="Total Amount Paid" value={booking.paidAt ? formatPence(booking.totalPence) : formatPence(0)} />
              </DetailBlock>
              <DetailBlock title="Driver Information">
                {booking.driver ? (
                  <div className="grid gap-3">
                    <div className="flex items-center gap-3">
                      {booking.driver.photoUrl || assignedDriver?.photoUrl ? <img src={booking.driver.photoUrl || assignedDriver?.photoUrl} alt="" className="h-14 w-14 rounded-full object-cover" /> : <span className="grid h-14 w-14 place-items-center rounded-full bg-card font-semibold">{booking.driver.initials}</span>}
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold">{booking.driver.name}</p>
                          {booking.driver.verified ? <VerifiedPartnerBadge /> : null}
                        </div>
                        <p className="text-sm text-muted">Rating {booking.driver.rating.toFixed(1)}</p>
                      </div>
                    </div>
                    <Item label="Vehicle Details" value={[booking.driver.colour, booking.driver.model].filter(Boolean).join(" · ") || "Not added"} />
                    <Item label="Registration Number" value={booking.driver.registration || "Not added"} />
                    <Item label="Phone Number" value={booking.driver.phone || "Not added"} />
                    <Item label="Assignment Status" value="Driver accepted" />
                  </div>
                ) : booking.assignment ? (
                  <div className="grid gap-2">
                    <p className="font-semibold">{booking.assignment.name}</p>
                    <p className="text-sm text-muted">Waiting for this driver to accept or decline the assignment.</p>
                    <Item label="Assignment Status" value="Waiting for driver response" />
                  </div>
                ) : (
                  <p className="font-semibold">No Driver Assigned</p>
                )}
              </DetailBlock>

              <div className="flex flex-wrap gap-2">
                {!booking.driver && !booking.assignment && booking.status !== "cancelled" && booking.status !== "completed" && booking.paidAt ? (
                  <ActionButton label="Assign Driver" onClick={() => { setAssignOpen(true); setDriverQuery(""); setDriverFilter("All"); }} />
                ) : null}
                {(booking.driver || booking.assignment) && booking.status !== "cancelled" && booking.status !== "completed" ? (
                  <ActionButton label="Reassign Driver" onClick={() => { setAssignOpen(true); setDriverQuery(""); setDriverFilter("All"); }} />
                ) : null}
                {assignedId ? <Link href={`/admin/partners/${assignedId}`} className="inline-flex min-h-10 items-center rounded-full border border-border px-3 text-xs font-semibold">View Driver Profile</Link> : null}
                {booking.driver?.phone || assignedDriver?.phone ? <a href={`tel:${booking.driver?.phone || assignedDriver?.phone}`} className="inline-flex min-h-10 items-center rounded-full border border-border px-3 text-xs font-semibold">Contact Driver</a> : null}
                <a href={`mailto:${booking.passenger.email}`} className="inline-flex min-h-10 items-center rounded-full border border-border px-3 text-xs font-semibold">Contact Customer</a>
                <Link href="/admin/payments" className="inline-flex min-h-10 items-center rounded-full border border-border px-3 text-xs font-semibold">View Payment</Link>
                <button type="button" className="min-h-10 rounded-full border border-border px-3 text-xs font-semibold" onClick={() => window.print()}>Download Receipt</button>
                {booking.status !== "cancelled" && booking.status !== "completed" ? <ActionButton label="Cancel Booking" onClick={() => save.mutate({ id: booking.id, action: "cancel" })} /> : null}
                {booking.status !== "cancelled" && booking.status !== "completed" ? <ActionButton label="Mark as Completed" onClick={() => save.mutate({ id: booking.id, action: "complete", override: true })} /> : null}
                <ActionButton label="View Activity Log" onClick={() => setShowLog(true)} />
              </div>

              {showLog ? (
                <section>
                  <h3 className="font-semibold">Activity Log</h3>
                  <ul className="mt-3 grid gap-2">
                    {audit.filter((entry) => entry.bookingId === booking.id || entry.reference === booking.reference).map((entry) => (
                      <li key={entry.id} className="rounded-xl bg-card px-3 py-2 text-sm">
                        <span className="font-semibold">{entry.action}</span>
                        <span className="block text-muted">{entry.driverName || "No driver"} · {entry.adminEmail || "System"} · {new Date(entry.createdAt).toLocaleString("en-GB", { timeZone: "Europe/London" })}</span>
                        {entry.reason ? <span className="block">{entry.reason}</span> : null}
                      </li>
                    ))}
                    {audit.filter((entry) => entry.bookingId === booking.id || entry.reference === booking.reference).length === 0 ? <li className="text-sm text-muted">No activity has been recorded for this booking yet.</li> : null}
                  </ul>
                </section>
              ) : null}
            </div>
          </section>
        </div>
      ) : null}

      {booking && assignOpen ? (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-[#102443]/50 p-4" role="dialog" aria-modal="true" aria-labelledby="assign-driver-title">
          <section className="flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-[1.5rem] bg-surface shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
              <div>
                <h2 id="assign-driver-title" className="text-xl font-semibold">Assign Driver</h2>
                <p className="text-sm text-muted">{booking.reference} · {booking.flight.airportLabel}</p>
              </div>
              <button type="button" className="min-h-10 rounded-full border border-border px-3 text-sm font-semibold" onClick={() => setAssignOpen(false)}>Close</button>
            </div>
            <div className="grid gap-3 px-5 py-4">
              <input className={field} value={driverQuery} onChange={(event) => setDriverQuery(event.target.value)} placeholder="Search name, driver ID, city, registration or vehicle" aria-label="Search drivers" />
              <div className="flex flex-wrap gap-2">
                {["All", "Available", "Busy", "Offline", "Verified Drivers", "Unverified Drivers", "Small Vehicle", "Large Vehicle", "XL", "XXL", "Highest Rated", ...(locationReady ? ["Nearest to Airport"] : [])].map((item) => (
                  <button key={item} type="button" onClick={() => setDriverFilter(item)} className={`min-h-9 rounded-full px-3 text-xs font-semibold ${driverFilter === item ? "bg-primary text-primary-foreground" : "bg-card"}`}>{item}</button>
                ))}
              </div>
            </div>
            <ul className="grid gap-3 overflow-y-auto px-5 pb-5 md:grid-cols-2">
              {driverMatches.length === 0 ? <li className="text-sm text-muted">{drivers.length === 0 ? "No approved partner drivers are available to assign." : "No partner drivers match this search."}</li> : null}
              {driverMatches.map((driver) => {
                const distance = driverDistance(driver, booking);
                return (
                  <li key={driver.partnerId}>
                    <button type="button" className="flex w-full gap-3 rounded-2xl border border-border p-3 text-left" onClick={() => setPendingDriver(driver)}>
                      {driver.photoUrl ? <img src={driver.photoUrl} alt="" className="h-14 w-14 rounded-full object-cover" /> : <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-card font-semibold">{driver.initials}</span>}
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-2 font-semibold">{driver.name}{driver.verified ? <VerifiedPartnerBadge /> : null}</span>
                        <span className="block text-sm text-muted">Rating {driver.rating.toFixed(1)} · {driver.status} · {driver.verified ? "Verified" : "Unverified"}</span>
                        <span className="block text-sm text-muted">{driver.vehicleLabel} · {driver.model}</span>
                        <span className="block text-sm text-muted">{driver.registration || "Registration not added"} · {driver.city || "City not added"}</span>
                        {distance != null ? <span className="block text-xs text-muted">{distance.toFixed(1)} miles from the airport</span> : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      ) : null}

      {booking && pendingDriver ? (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-[#102443]/50 p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-assign-title">
          <section className="w-full max-w-md rounded-[1.5rem] bg-surface p-6 shadow-xl">
            <h2 id="confirm-assign-title" className="text-lg font-semibold">Assign this booking to {pendingDriver.name}?</h2>
            <p className="mt-2 text-sm leading-6 text-muted">The booking leaves the public driver queue. {pendingDriver.name} must accept or decline the assignment.</p>
            <div className="mt-4 flex gap-2">
              <button type="button" disabled={save.isPending} className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60" onClick={() => save.mutate({ id: booking.id, partnerId: pendingDriver.partnerId, override: booking.status === "en_route" || booking.status === "picked_up", reason: "Admin assignment" })}>
                {save.isPending ? "Assigning…" : "Confirm Assignment"}
              </button>
              <button type="button" className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => setPendingDriver(null)}>Cancel</button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}

function CardItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
      <dt className="text-muted">{label}</dt>
      <dd className="ml-auto min-w-0 break-words text-right font-medium">{value}</dd>
    </div>
  );
}

function DetailBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-card p-4">
      <h3 className="font-semibold">{title}</h3>
      <div className="mt-3 grid gap-2 text-sm">{children}</div>
    </section>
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

function ActionButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" className="min-h-10 rounded-full border border-border px-3 text-xs font-semibold" onClick={onClick}>{label}</button>;
}
