"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { currentAccount } from "@/lib/auth/client";
import { pickupAirports } from "@/lib/pickup/airports";
import { savePickupDraft } from "@/lib/pickup/draft";
import { formatMinutes, formatPence } from "@/lib/pickup/money";
import { CountryField } from "./country-field";
import type { AddonConfig, PlaceSuggestion, RouteQuote } from "@/lib/pickup/types";
import { Button } from "@/components/ui/button";
import { MapPreview } from "./map-preview";

const field = "min-h-12 w-full rounded-2xl border border-border bg-background px-4 text-base outline-none focus:border-primary";

type Passenger = { firstName: string; lastName: string; email: string; phone: string };

export function BookingFlow() {
  const router = useRouter();
  const listId = useId();
  const [passenger, setPassenger] = useState<Passenger>({ firstName: "", lastName: "", email: "", phone: "" });
  const [departureCountry, setDepartureCountry] = useState("");
  const [airportId, setAirportId] = useState("LHR");
  const [airportOther, setAirportOther] = useState("");
  const [airline, setAirline] = useState("");
  const [flightNumber, setFlightNumber] = useState("");
  const [arrivalDate, setArrivalDate] = useState("");
  const [arrivalTime, setArrivalTime] = useState("");
  const [passengers, setPassengers] = useState(1);
  const [largeBags, setLargeBags] = useState(1);
  const [cabinBags, setCabinBags] = useState(1);
  const [childSeat, setChildSeat] = useState(false);
  const [assistance, setAssistance] = useState(false);
  const [notes, setNotes] = useState("");
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [destinationId, setDestinationId] = useState("");
  const [destinationLabel, setDestinationLabel] = useState("");
  const [vehicleId, setVehicleId] = useState("economy");
  const [addons, setAddons] = useState<string[]>([]);
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const next = new Date();
    next.setDate(next.getDate() + 1);
    setArrivalDate(next.toISOString().slice(0, 10));
    setArrivalTime("14:30");
    void currentAccount().then((account) => {
      if (!account) return;
      setPassenger({
        firstName: account.firstName,
        lastName: account.lastName,
        email: account.email,
        phone: account.phone,
      });
    });
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [query]);

  const catalog = useQuery({
    queryKey: ["pickup-catalog"],
    queryFn: async () => {
      const response = await fetch("/api/pickup/catalog");
      if (!response.ok) throw new Error("Rates are unavailable.");
      return (await response.json()) as {
        vehicles: { id: string; name: string; description: string; passengers: number; largeBags: number; cabinBags: number }[];
        addons: AddonConfig[];
      };
    },
  });

  const places = useQuery({
    queryKey: ["pickup-places", debounced],
    enabled: canSearchAddress(debounced) && debounced !== destinationLabel,
    queryFn: async () => {
      const response = await fetch(`/api/pickup/places?q=${encodeURIComponent(debounced)}`);
      const body = (await response.json()) as { suggestions?: PlaceSuggestion[]; message?: string };
      return body.suggestions ?? [];
    },
  });

  const place = useQuery({
    queryKey: ["pickup-place", destinationId],
    enabled: Boolean(destinationId),
    queryFn: async () => {
      const response = await fetch(`/api/pickup/place?id=${encodeURIComponent(destinationId)}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Address unavailable");
      return body.destination as RouteQuote["destination"];
    },
  });

  const quoteQuery = useQuery({
    queryKey: ["pickup-quote", airportId, airportOther, destinationId, arrivalDate, arrivalTime, passengers, largeBags, cabinBags, promo],
    enabled: Boolean(destinationId && arrivalDate && arrivalTime && (airportId !== "OTHER" || airportOther.trim().length > 2)),
    placeholderData: (previous) => previous,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const response = await fetch("/api/pickup/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          airportId,
          airportOther,
          destinationId,
          arrivalDate,
          arrivalTime,
          passengers,
          largeBags,
          cabinBags,
          promoCode: promo,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "We could not price that route.");
      return body.quote as RouteQuote;
    },
  });

  const quote = quoteQuery.data;
  useEffect(() => {
    if (!quote) return;
    const current = quote.fares.find((fare) => fare.vehicleId === vehicleId);
    if (current?.available) return;
    const next = quote.fares.find((fare) => fare.available);
    if (next) setVehicleId(next.vehicleId);
  }, [quote, vehicleId]);

  useEffect(() => {
    setAddons((current) => {
      const withSeat = childSeat ? Array.from(new Set([...current, "child-seat"])) : current.filter((id) => id !== "child-seat");
      return withSeat.length === current.length && withSeat.every((id, index) => id === current[index]) ? current : withSeat;
    });
  }, [childSeat]);

  const fare = quote?.fares.find((item) => item.vehicleId === vehicleId) ?? null;
  const addonList = quote?.addons ?? catalog.data?.addons ?? [];
  const vehicleList = catalog.data?.vehicles ?? [];
  const vehicleName = vehicleList.find((vehicle) => vehicle.id === vehicleId)?.name ?? "Vehicle";
  const selectedAddons = addonList.filter((addon) => addons.includes(addon.id));
  const total = (fare?.farePence ?? 0) + selectedAddons.reduce((sum, addon) => sum + addon.pricePence, 0);
  const suggestions = places.data ?? [];

  async function acceptTypedAddress() {
    const typed = query.trim();
    if (typed.length < 3) return;
    setError(null);
    setOpen(false);
    const response = await fetch(`/api/pickup/place?q=${encodeURIComponent(typed)}`);
    const body = await response.json();
    if (!response.ok || !body.destination) {
      setError(body.message || "That UK postcode or address could not be found.");
      return;
    }
    setDestinationId(body.destination.id);
    setDestinationLabel(body.destination.label);
    setQuery(body.destination.postcode || body.destination.address || typed);
  }

  function choosePlace(suggestion: PlaceSuggestion) {
    setDestinationId(suggestion.id);
    setDestinationLabel(suggestion.label);
    setQuery(suggestion.label);
    setOpen(false);
  }

  function toggleAddon(id: string) {
    if (id === "child-seat") {
      setChildSeat((value) => !value);
      return;
    }
    setAddons((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  function confirm() {
    setError(null);
    if (!departureCountry) {
      setError("Choose the country you are flying from.");
      return;
    }
    if (!passenger.firstName || !passenger.lastName || !passenger.email.includes("@") || passenger.phone.trim().length < 8) {
      setError("Add your name, email and a phone number we can reach.");
      return;
    }
    if (!fare?.available || !quote) {
      setError("Choose a vehicle that fits the passengers and luggage.");
      return;
    }
    savePickupDraft({
      airportId,
      airportOther,
      destinationId,
      arrivalDate,
      arrivalTime,
      passengers,
      largeBags,
      cabinBags,
      promoCode: promo,
      vehicleId,
      addonIds: addons,
      passenger,
      airline,
      flightNumber,
      departureCountry,
      childSeat,
      assistance,
      notes,
      quote,
      vehicleName,
      totalPence: total,
    });
    router.push("/airport-pickup/review");
  }

  return (
    <div className="mx-auto grid max-w-6xl items-start gap-8 px-5 py-10 md:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:py-14">
      <div className="grid gap-8">
        <header>
          <p className="text-sm font-semibold text-primary">Airport pickup</p>
          <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.04em] md:text-5xl">Your first ride, priced before you land.</h1>
          <p className="mt-3 max-w-xl text-base leading-7 text-muted">Choose the airport and the address. The fare, distance and time update as you go.</p>
        </header>

        <section className="grid gap-4 rounded-[1.5rem] border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold">Passenger details</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="First name" value={passenger.firstName} onChange={(value) => setPassenger({ ...passenger, firstName: value })} />
            <Field label="Last name" value={passenger.lastName} onChange={(value) => setPassenger({ ...passenger, lastName: value })} />
            <Field label="Email address" type="email" value={passenger.email} onChange={(value) => setPassenger({ ...passenger, email: value })} />
            <Field label="Phone number" type="tel" value={passenger.phone} onChange={(value) => setPassenger({ ...passenger, phone: value })} />
          </div>
        </section>

        <section className="grid gap-4 rounded-[1.5rem] border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold">Flight</h2>
          <CountryField value={departureCountry} onChange={setDepartureCountry} />
          <label className="grid gap-2 text-sm font-medium">
            Arrival airport
            <select className={field} value={airportId} onChange={(event) => setAirportId(event.target.value)}>
              {pickupAirports.map((airport) => (
                <option key={airport.id} value={airport.id}>
                  {airport.name} ({airport.code})
                </option>
              ))}
              <option value="OTHER">Other</option>
            </select>
          </label>
          {airportId === "OTHER" ? <Field label="Which airport?" value={airportOther} onChange={setAirportOther} /> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Airline" value={airline} onChange={setAirline} />
            <Field label="Flight number" value={flightNumber} onChange={(value) => setFlightNumber(value.toUpperCase())} />
            <Field label="Arrival date" type="date" value={arrivalDate} onChange={setArrivalDate} />
            <Field label="Arrival time" type="time" value={arrivalTime} onChange={(value) => setArrivalTime(value.slice(0, 5))} />
          </div>
        </section>

        <section className="grid gap-4 rounded-[1.5rem] border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold">Who is travelling</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <NumberField label="Passengers" value={passengers} min={1} max={8} onChange={setPassengers} />
            <NumberField label="Large suitcases" value={largeBags} min={0} max={12} onChange={setLargeBags} />
            <NumberField label="Cabin bags" value={cabinBags} min={0} max={12} onChange={setCabinBags} />
          </div>
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" checked={childSeat} onChange={(event) => setChildSeat(event.target.checked)} />
            Child seat required
          </label>
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" checked={assistance} onChange={(event) => setAssistance(event.target.checked)} />
            Special assistance required
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Additional notes
            <textarea className={`${field} min-h-24 py-3`} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </label>
        </section>

        <section className="grid gap-3 rounded-[1.5rem] border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold">Destination</h2>
          <label className="grid gap-2 text-sm font-medium" htmlFor={listId}>
            UK address
            <span className="font-normal text-muted">Postcode, such as SW1A 1AA, or the full address.</span>
            <input
              id={listId}
              className={field}
              role="combobox"
              aria-expanded={open}
              aria-controls={`${listId}-list`}
              aria-autocomplete="list"
              placeholder="SW1A 1AA or 10 Downing Street, London"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setDestinationId("");
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={(event) => {
                if (!open || suggestions.length === 0) return;
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  setActive((index) => Math.min(index + 1, suggestions.length - 1));
                }
                if (event.key === "ArrowUp") {
                  event.preventDefault();
                  setActive((index) => Math.max(index - 1, 0));
                }
                if (event.key === "Enter" && suggestions[active]) {
                  event.preventDefault();
                  choosePlace(suggestions[active]);
                }
              }}
            />
          </label>
          {open && canSearchAddress(query.trim()) ? (
            <ul id={`${listId}-list`} role="listbox" className="overflow-hidden rounded-2xl border border-border">
              {places.isFetching ? <li className="px-4 py-3 text-sm text-muted">Searching UK postcodes and addresses…</li> : null}
              {!places.isFetching && suggestions.length === 0 ? <li className="px-4 py-3 text-sm text-muted">Nothing matched yet. You can still use what you typed.</li> : null}
              {suggestions.map((suggestion, index) => (
                <li key={suggestion.id} role="option" aria-selected={index === active}>
                  <button
                    type="button"
                    className={`block w-full px-4 py-3 text-left ${index === active ? "bg-lavender" : "bg-background"}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => choosePlace(suggestion)}
                  >
                    <span className="block font-semibold">{suggestion.label}</span>
                    <span className="block text-sm text-muted">{suggestion.secondary}</span>
                  </button>
                </li>
              ))}
              <li>
                <button type="button" className="block w-full border-t border-border bg-background px-4 py-3 text-left text-sm font-semibold" onMouseDown={(event) => event.preventDefault()} onClick={() => void acceptTypedAddress()}>
                  Use “{query.trim()}”
                </button>
              </li>
            </ul>
          ) : null}
          {place.data ? (
            <p className="text-sm leading-6 text-muted">
              {place.data.address}
              {place.data.city ? ` · ${place.data.city}` : ""}
              {place.data.county ? ` · ${place.data.county}` : ""}
              {place.data.postcode ? ` · ${place.data.postcode}` : ""}
            </p>
          ) : null}
        </section>

        <section>
          <h2 className="text-lg font-semibold">Vehicle</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {vehicleList.map((vehicle) => {
              const priced = quote?.fares.find((item) => item.vehicleId === vehicle.id);
              const selected = vehicle.id === vehicleId;
              return (
                <li key={vehicle.id}>
                  <button
                    type="button"
                    disabled={priced ? !priced.available : false}
                    onClick={() => setVehicleId(vehicle.id)}
                    className={`h-full w-full rounded-[1.35rem] border p-4 text-left ${selected ? "border-primary bg-lavender" : "border-border bg-surface"} disabled:opacity-50`}
                  >
                    <VehicleArt id={vehicle.id} />
                    <span className="mt-3 block font-semibold">{vehicle.name}</span>
                    <span className="mt-1 block text-sm text-muted">{vehicle.description}</span>
                    <span className="mt-3 block text-sm">
                      {vehicle.passengers} passengers · {vehicle.largeBags} large cases
                    </span>
                    <span className="mt-2 block text-sm text-muted">{quote ? `${formatMinutes(quote.minutes)} drive` : "Time appears with the fare"}</span>
                    <span className="mt-1 block text-lg font-semibold">{priced ? formatPence(priced.farePence) : quoteQuery.isFetching ? "Calculating…" : "Add a destination"}</span>
                    {priced?.unavailableReason ? <span className="mt-1 block text-xs text-danger">{priced.unavailableReason}</span> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold">Optional services</h2>
          <ul className="mt-3 grid gap-2">
            {addonList.map((addon) => (
              <li key={addon.id}>
                <label className="flex items-start gap-3 rounded-2xl border border-border bg-surface px-4 py-3">
                  <input className="mt-1" type="checkbox" checked={addons.includes(addon.id)} onChange={() => toggleAddon(addon.id)} />
                  <span>
                    <span className="block font-semibold">
                      {addon.name} · {formatPence(addon.pricePence)}
                    </span>
                    <span className="block text-sm text-muted">{addon.description}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <aside className="grid gap-4 lg:sticky lg:top-24">
        <MapPreview
          path={quote?.path ?? []}
          origin={quote?.origin.label ?? ""}
          destination={quote?.destination.label ?? destinationLabel}
          miles={quote?.miles ?? null}
          minutes={quote?.minutes ?? null}
          loading={quoteQuery.isFetching}
        />
        <section className="rounded-[1.5rem] border border-border bg-surface p-5" aria-live="polite">
          <h2 className="text-lg font-semibold">Booking summary</h2>
          {quoteQuery.isFetching ? <p className="mt-2 text-sm text-primary">Updating the fare…</p> : null}
          {quoteQuery.error ? <p className="mt-2 text-sm text-danger">{quoteQuery.error.message}</p> : null}
          <dl className="mt-4 grid gap-2 text-sm">
            <Row label="From" value={departureCountry || "Choose a country"} />
            <Row label="Pickup" value={quote?.origin.label ?? "Choose an airport"} />
            <Row label="Destination" value={quote?.destination.label ?? "Search for an address"} />
            <Row label="Distance" value={quote ? `${quote.miles.toFixed(1)} miles` : "—"} />
            <Row label="Duration" value={quote ? formatMinutes(quote.minutes) : "—"} />
            <Row label="Vehicle" value={vehicleName} />
            <Row label="Passengers" value={String(passengers)} />
            <Row label="Luggage" value={`${largeBags} large · ${cabinBags} cabin`} />
            {fare ? <Row label="Base fare" value={formatPence(fare.basePence)} /> : null}
            {fare ? <Row label="Distance charge" value={formatPence(fare.distancePence)} /> : null}
            {fare ? <Row label="Time charge" value={formatPence(fare.timePence)} /> : null}
            {fare ? <Row label="Airport fee" value={formatPence(fare.airportPence)} /> : null}
            {fare && fare.multiplier !== 1 ? <Row label="Vehicle multiplier" value={`×${fare.multiplier}`} /> : null}
            {fare?.surchargePence ? <Row label={fare.surchargeLabel ?? "Surcharge"} value={formatPence(fare.surchargePence)} /> : null}
            {fare?.discountPence ? <Row label={fare.discountLabel ?? "Discount"} value={`−${formatPence(fare.discountPence)}`} /> : null}
            {selectedAddons.map((addon) => (
              <Row key={addon.id} label={addon.name} value={formatPence(addon.pricePence)} />
            ))}
          </dl>
          <p className="mt-4 text-2xl font-semibold">{fare ? formatPence(total) : "Fare appears here"}</p>
          <form
            className="mt-4 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setPromo(promoInput.trim());
            }}
          >
            <input className={field} placeholder="Code" aria-label="Discount code" value={promoInput} onChange={(event) => setPromoInput(event.target.value)} />
            <Button type="submit" variant="secondary">
              Apply
            </Button>
          </form>
          {quote?.discountMessage ? <p className="mt-2 text-sm text-danger">{quote.discountMessage}</p> : null}
          {error ? (
            <p className="mt-3 text-sm text-danger" role="alert">
              {error}
            </p>
          ) : null}
          <Button type="button" className="mt-4 w-full" disabled={!fare || quoteQuery.isFetching} onClick={confirm}>
            Review booking
          </Button>
        </section>
      </aside>
    </div>
  );
}

function canSearchAddress(value: string) {
  const compact = value.toUpperCase().replace(/\s+/g, "");
  if (/^[A-Z]{1,2}\d/.test(compact)) return compact.length >= 2;
  return value.trim().length >= 5;
}

function Field({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (value: string) => void; type?: string }) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      {label}
      <input className={field} type={type} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function NumberField({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      {label}
      <input className={field} type="number" min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

function VehicleArt({ id }: { id: string }) {
  const width = id === "van" ? 86 : id === "family" ? 78 : 70;
  return (
    <svg viewBox="0 0 120 48" className="h-12 w-auto" aria-hidden="true">
      <rect x="8" y="18" width={width} height="16" rx="6" className="fill-primary" />
      <path d={id === "van" ? "M18 18l10-8h40l8 8" : "M22 18l12-9h28l8 9"} className="fill-foreground" />
      <circle cx="28" cy="36" r="5" className="fill-foreground" />
      <circle cx={width - 8} cy="36" r="5" className="fill-foreground" />
    </svg>
  );
}
