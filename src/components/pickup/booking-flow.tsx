"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { PhoneField } from "@/components/auth/fields";
import { currentAccount } from "@/lib/auth/client";
import { detectCountryIso, findCountry, splitInternationalPhone } from "@/lib/auth/countries";
import { pickupAirports } from "@/lib/pickup/airports";
import { savePickupDraft } from "@/lib/pickup/draft";
import { formatMinutes, formatPence } from "@/lib/pickup/money";
import { CountryField } from "./country-field";
import type { PlaceSuggestion, RouteQuote } from "@/lib/pickup/types";
import { Button } from "@/components/ui/button";
import { MapPreview } from "./map-preview";

const field = "min-h-12 w-full rounded-2xl border border-border bg-background px-4 text-base outline-none focus:border-primary";

type Passenger = { firstName: string; lastName: string; email: string; phone: string };
type CatalogVehicle = { id: string; name: string; description: string; passengers: number; largeBags: number; cabinBags: number; comfort?: string; multiplier?: number };

const passengerOptions = [
  { label: "1", value: 1 },
  { label: "2", value: 2 },
  { label: "3", value: 3 },
  { label: "4", value: 4 },
  { label: "5+", value: 5 },
  { label: "8+", value: 8 },
];

const luggageOptions = [
  { label: "1", value: 1 },
  { label: "2", value: 2 },
  { label: "3", value: 3 },
  { label: "4", value: 4 },
  { label: "5+", value: 5 },
];

export function BookingFlow() {
  const router = useRouter();
  const listId = useId();
  const [step, setStep] = useState<"form" | "vehicles">("form");
  const [fullName, setFullName] = useState("");
  const [passenger, setPassenger] = useState<Passenger>({ firstName: "", lastName: "", email: "", phone: "" });
  const [phoneCountry, setPhoneCountry] = useState("GB");
  const [phoneNational, setPhoneNational] = useState("");
  const phoneIso = useRef(phoneCountry);
  const phoneLocal = useRef(phoneNational);
  const [departureCountry, setDepartureCountry] = useState("");
  const [airportId, setAirportId] = useState("LHR");
  const [arrivalDate, setArrivalDate] = useState("");
  const [arrivalTime, setArrivalTime] = useState("");
  const [passengers, setPassengers] = useState(1);
  const [largeBags, setLargeBags] = useState(1);
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [destinationId, setDestinationId] = useState("");
  const [destinationLabel, setDestinationLabel] = useState("");
  const [manual, setManual] = useState(false);
  const [manualAddress, setManualAddress] = useState("");
  const [manualCity, setManualCity] = useState("");
  const [manualPostcode, setManualPostcode] = useState("");
  const [vehicleId, setVehicleId] = useState("small");
  const [error, setError] = useState<string | null>(null);
  const [quoting, setQuoting] = useState(false);

  useEffect(() => {
    const next = new Date();
    next.setDate(next.getDate() + 1);
    setArrivalDate(next.toISOString().slice(0, 10));
    setArrivalTime("14:30");
    setPhoneCountry(detectCountryIso());
    void currentAccount().then((account) => {
      if (!account) return;
      const name = `${account.firstName} ${account.lastName}`.trim();
      setFullName(name);
      if (account.phone) {
        const saved = splitInternationalPhone(account.phone);
        phoneIso.current = saved.iso;
        phoneLocal.current = saved.national;
        setPhoneCountry(saved.iso);
        setPhoneNational(saved.national);
      }
      setPassenger({
        firstName: account.firstName,
        lastName: account.lastName || account.firstName,
        email: account.email,
        phone: account.phone || "",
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
      return (await response.json()) as { vehicles: CatalogVehicle[] };
    },
  });

  const places = useQuery({
    queryKey: ["pickup-places", debounced],
    enabled: !manual && !destinationId && canSearchAddress(debounced),
    queryFn: async () => {
      const response = await fetch(`/api/pickup/places?q=${encodeURIComponent(debounced)}`);
      const body = (await response.json()) as { suggestions?: PlaceSuggestion[] };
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
    queryKey: ["pickup-quote", airportId, destinationId, arrivalDate, arrivalTime, passengers, largeBags],
    enabled: step === "vehicles" && Boolean(destinationId && arrivalDate && arrivalTime),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const response = await fetch("/api/pickup/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          airportId,
          airportOther: "",
          destinationId,
          arrivalDate,
          arrivalTime,
          passengers,
          largeBags,
          cabinBags: 0,
          promoCode: "",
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

  const fare = quote?.fares.find((item) => item.vehicleId === vehicleId) ?? null;
  const vehicleList = catalog.data?.vehicles ?? [];
  const vehicleName = vehicleList.find((vehicle) => vehicle.id === vehicleId)?.name ?? "Vehicle";
  const suggestions = places.data ?? [];

  function savePhone(iso: string, national: string) {
    phoneIso.current = iso;
    phoneLocal.current = national;
    setPhoneCountry(iso);
    setPhoneNational(national);
    const dial = findCountry(iso).dial;
    setPassenger((current) => ({ ...current, phone: national.trim() ? `${dial} ${national.trim()}` : "" }));
  }

  function applyName(value: string) {
    setFullName(value);
    const parts = value.trim().split(/\s+/).filter(Boolean);
    setPassenger((current) => ({
      ...current,
      firstName: parts[0] ?? "",
      lastName: parts.slice(1).join(" ") || parts[0] || "",
    }));
  }

  async function acceptManualAddress() {
    setError(null);
    if (!manualAddress.trim() || !manualCity.trim() || !manualPostcode.trim()) {
      setError("Enter the full address, town or city, and postcode.");
      return false;
    }
    const params = new URLSearchParams({
      address: manualAddress.trim(),
      city: manualCity.trim(),
      postcode: manualPostcode.trim(),
    });
    const response = await fetch(`/api/pickup/place?${params.toString()}`);
    const body = await response.json();
    if (!response.ok || !body.destination) {
      setError(body.message || "We couldn't find that address. Please check the postcode or continue typing.");
      return false;
    }
    setDestinationId(body.destination.id);
    setDestinationLabel(body.destination.address || body.destination.label);
    setQuery(body.destination.address || manualAddress.trim());
    setOpen(false);
    return true;
  }

  function choosePlace(suggestion: PlaceSuggestion) {
    setDestinationId(suggestion.id);
    setDestinationLabel(suggestion.label);
    setQuery(suggestion.label);
    setOpen(false);
    setError(null);
  }

  function startManualEntry() {
    setManual(true);
    setOpen(false);
    setDestinationId("");
    setDestinationLabel("");
    setError(null);
  }

  async function bookRide() {
    setError(null);
    if (!fullName.trim() || !passenger.email.includes("@")) {
      setError("Your name and email need to be on the booking.");
      return;
    }
    if (passenger.phone.trim().length < 8) {
      setError("Enter a phone number we can reach.");
      return;
    }
    if (!departureCountry) {
      setError("Choose the country you are travelling from.");
      return;
    }
    if (!arrivalDate || !arrivalTime) {
      setError("Add the arrival date and arrival time.");
      return;
    }
    if (manual) {
      setQuoting(true);
      const accepted = await acceptManualAddress();
      setQuoting(false);
      if (!accepted) return;
    } else if (!destinationId) {
      setError(query.trim() ? "We couldn't find that address. Please check the postcode or continue typing." : "Choose a destination address from the suggestions.");
      return;
    }
    setQuoting(true);
    setStep("vehicles");
    setQuoting(false);
  }

  function continueToPayment() {
    setError(null);
    if (!fare?.available || !quote) {
      setError("Choose a vehicle that fits the passengers and luggage.");
      return;
    }
    savePickupDraft({
      airportId,
      airportOther: "",
      destinationId,
      arrivalDate,
      arrivalTime,
      passengers,
      largeBags,
      cabinBags: 0,
      promoCode: "",
      vehicleId,
      addonIds: [],
      passenger,
      airline: "",
      flightNumber: "",
      departureCountry,
      childSeat: false,
      assistance: false,
      notes: "",
      quote,
      vehicleName,
      totalPence: fare.farePence,
    });
    router.push("/airport-pickup/review");
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 md:px-8 lg:py-14">
      <header className="max-w-3xl">
        <p className="text-sm font-semibold text-primary">Airport pickup</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.04em] md:text-5xl">Book your airport transfer before you fly.</h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-muted">Add your journey, see a fixed fare, then pay. A professional driver is assigned before you land.</p>
        <ol className="mt-6 flex flex-wrap gap-2 text-sm font-semibold">
          <li className={`rounded-full px-3 py-1 ${step === "form" ? "bg-primary text-primary-foreground" : "bg-card"}`}>1. Journey</li>
          <li className={`rounded-full px-3 py-1 ${step === "vehicles" ? "bg-primary text-primary-foreground" : "bg-card"}`}>2. Vehicle</li>
          <li className="rounded-full bg-card px-3 py-1">3. Payment</li>
        </ol>
      </header>

      {step === "form" ? (
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="grid gap-6">
            <section className="grid gap-4 rounded-[1.5rem] border border-border bg-surface p-5">
              <h2 className="text-lg font-semibold">Traveller information</h2>
              <label className="grid gap-2 text-sm font-medium">
                Full name
                <input className={field} value={fullName} onChange={(event) => applyName(event.target.value)} autoComplete="name" />
              </label>
              <label className="grid gap-2 text-sm font-medium">
                Email address
                <input className={field} type="email" value={passenger.email} onChange={(event) => setPassenger({ ...passenger, email: event.target.value })} autoComplete="email" />
              </label>
              <PhoneField
                countryIso={phoneCountry}
                phone={phoneNational}
                onCountry={(iso) => savePhone(iso, phoneLocal.current)}
                onPhone={(value) => savePhone(phoneIso.current, value)}
                onBlur={() => undefined}
              />
            </section>

            <section className="grid gap-4 rounded-[1.5rem] border border-border bg-surface p-5">
              <h2 className="text-lg font-semibold">Journey information</h2>
              <CountryField value={departureCountry} onChange={setDepartureCountry} />
              <label className="grid gap-2 text-sm font-medium">
                Arrival airport
                <select className={field} value={airportId} onChange={(event) => setAirportId(event.target.value)}>
                  {pickupAirports.map((airport) => (
                    <option key={airport.id} value={airport.id}>
                      {airport.name} ({airport.code})
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-2 text-sm font-medium">
                  Arrival date
                  <input className={field} type="date" value={arrivalDate} onChange={(event) => setArrivalDate(event.target.value)} />
                </label>
                <label className="grid gap-2 text-sm font-medium">
                  Arrival time
                  <input className={field} type="time" value={arrivalTime} onChange={(event) => setArrivalTime(event.target.value.slice(0, 5))} />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-2 text-sm font-medium">
                  Number of passengers
                  <select className={field} value={passengers} onChange={(event) => setPassengers(Number(event.target.value))}>
                    {passengerOptions.map((option) => (
                      <option key={option.label} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-2 text-sm font-medium">
                  Number of luggage items
                  <select className={field} value={largeBags} onChange={(event) => setLargeBags(Number(event.target.value))}>
                    {luggageOptions.map((option) => (
                      <option key={option.label} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </label>
              </div>
            </section>

            <section className="grid gap-3 rounded-[1.5rem] border border-border bg-surface p-5">
              <h2 className="text-lg font-semibold">Destination</h2>
              {manual ? (
                <div className="grid gap-3">
                  <label className="grid gap-2 text-sm font-medium">
                    Full Address
                    <input className={field} value={manualAddress} onChange={(event) => { setManualAddress(event.target.value); setDestinationId(""); }} autoComplete="street-address" />
                  </label>
                  <label className="grid gap-2 text-sm font-medium">
                    Town/City
                    <input className={field} value={manualCity} onChange={(event) => { setManualCity(event.target.value); setDestinationId(""); }} autoComplete="address-level2" />
                  </label>
                  <label className="grid gap-2 text-sm font-medium">
                    Postcode
                    <input className={field} value={manualPostcode} onChange={(event) => { setManualPostcode(event.target.value.toUpperCase()); setDestinationId(""); }} autoComplete="postal-code" />
                  </label>
                  <button type="button" className="justify-self-start text-sm font-semibold text-primary" onClick={() => { setManual(false); setDestinationId(""); setError(null); }}>
                    Search for an address instead
                  </button>
                </div>
              ) : (
                <>
                  <label className="relative grid gap-2 text-sm font-medium" htmlFor={listId}>
                    Destination Address or Postcode (England)
                    <input
                      id={listId}
                      className={field}
                      role="combobox"
                      aria-expanded={open}
                      aria-controls={`${listId}-list`}
                      aria-autocomplete="list"
                      aria-activedescendant={open && suggestions[active] ? `${listId}-option-${active}` : undefined}
                      placeholder="Enter your postcode (e.g. M1 1AE) or start typing your address..."
                      value={query}
                      autoComplete="off"
                      onChange={(event) => {
                        setQuery(event.target.value);
                        setDestinationId("");
                        setDestinationLabel("");
                        setActive(0);
                        setOpen(true);
                        setError(null);
                      }}
                      onFocus={() => setOpen(true)}
                      onBlur={() => window.setTimeout(() => setOpen(false), 120)}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") {
                          setOpen(false);
                          return;
                        }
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
                  {open && canSearchAddress(query.trim()) && !destinationId ? (
                    <ul id={`${listId}-list`} role="listbox" className="max-h-80 overflow-auto rounded-2xl border border-border">
                      {places.isFetching || query.trim() !== debounced ? <li className="px-4 py-3 text-sm text-muted">Searching addresses…</li> : null}
                      {!places.isFetching && query.trim() === debounced && suggestions.length === 0 ? (
                        <li className="px-4 py-3 text-sm text-muted">We couldn&apos;t find that address. Please check the postcode or continue typing.</li>
                      ) : null}
                      {suggestions.map((suggestion, index) => (
                        <li key={suggestion.id} id={`${listId}-option-${index}`} role="option" aria-selected={index === active}>
                          <button
                            type="button"
                            className={`block min-h-12 w-full px-4 py-3 text-left ${index === active ? "bg-lavender" : "bg-background"}`}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => choosePlace(suggestion)}
                          >
                            <span className="block font-semibold">{suggestion.label}</span>
                            <span className="block text-sm text-muted">{suggestion.secondary}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {place.isFetching && destinationId ? <p className="text-sm text-muted">Loading the selected address…</p> : null}
                  {place.data ? (
                    <dl className="grid gap-1 text-sm leading-6 text-muted">
                      <div><dt className="inline font-medium text-foreground">Full Address: </dt><dd className="inline">{place.data.address}</dd></div>
                      <div><dt className="inline font-medium text-foreground">Town/City: </dt><dd className="inline">{place.data.city || "—"}</dd></div>
                      <div><dt className="inline font-medium text-foreground">Postcode: </dt><dd className="inline">{place.data.postcode || "—"}</dd></div>
                    </dl>
                  ) : null}
                  {place.error ? <p className="text-sm text-danger">{place.error.message}</p> : null}
                </>
              )}
              {manual ? null : (
                <button type="button" className="justify-self-start text-sm font-semibold text-primary" onClick={startManualEntry}>
                  Enter Address Manually
                </button>
              )}
            </section>
          </div>
          <aside className="grid h-fit gap-4 rounded-[1.5rem] border border-border bg-surface p-5 lg:sticky lg:top-24">
            <h2 className="text-lg font-semibold">Ready to price this ride?</h2>
            <p className="text-sm leading-6 text-muted">Book Ride calculates the driving distance and journey time from the airport to your address, then shows Small, Large, XL and XXL vehicles with a fixed fare.</p>
            {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
            <Button type="button" className="w-full" disabled={quoting} onClick={() => void bookRide()}>
              {quoting ? "Checking journey…" : "Book Ride"}
            </Button>
          </aside>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-semibold">Choose a vehicle</h2>
              <button type="button" className="text-sm font-semibold text-primary" onClick={() => setStep("form")}>Edit journey</button>
            </div>
            {quoteQuery.isFetching ? <p className="text-sm text-primary">Calculating distance, journey time and fares…</p> : null}
            {quoteQuery.error ? <p className="text-sm text-danger">{quoteQuery.error.message}</p> : null}
            {quote ? (
              <p className="text-sm text-muted">{quote.miles.toFixed(1)} miles · {formatMinutes(quote.minutes)} estimated journey time</p>
            ) : null}
            <ul className="grid gap-3 sm:grid-cols-2">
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
                      <span className="mt-3 block text-lg font-semibold">{vehicle.name}</span>
                      <span className="mt-1 block text-sm text-muted">{vehicle.description}</span>
                      <span className="mt-3 block text-sm">Maximum passengers: {vehicle.passengers}</span>
                      <span className="mt-1 block text-sm">Maximum luggage: {vehicle.id === "xxl" ? "Extra luggage" : vehicle.largeBags}</span>
                      <span className="mt-1 block text-sm">Estimated arrival comfort: {vehicle.comfort || "Standard comfort"}</span>
                      <span className="mt-3 block text-xl font-semibold">{priced ? formatPence(priced.farePence) : quoteQuery.isFetching ? "Calculating…" : "—"}</span>
                      {priced?.unavailableReason ? <span className="mt-1 block text-xs text-danger">{priced.unavailableReason}</span> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
          <aside className="grid h-fit gap-4 lg:sticky lg:top-24">
            <MapPreview
              path={quote?.path ?? []}
              origin={quote?.origin.label ?? ""}
              destination={quote?.destination.label ?? destinationLabel}
              miles={quote?.miles ?? null}
              minutes={quote?.minutes ?? null}
              loading={quoteQuery.isFetching}
            />
            <section className="rounded-[1.5rem] border border-border bg-surface p-5">
              <h2 className="text-lg font-semibold">Fixed fare</h2>
              <dl className="mt-4 grid gap-2 text-sm">
                <Row label="Pickup" value={quote?.origin.label ?? "Airport"} />
                <Row label="Destination" value={quote?.destination.label ?? destinationLabel} />
                <Row label="Distance" value={quote ? `${quote.miles.toFixed(1)} miles` : "—"} />
                <Row label="Journey time" value={quote ? formatMinutes(quote.minutes) : "—"} />
                <Row label="Vehicle" value={vehicleName} />
                {fare ? <Row label="Base Fare" value={formatPence(fare.basePence)} /> : null}
                {fare ? <Row label="Distance Charge" value={formatPence(fare.distancePence)} /> : null}
                {fare ? <Row label="Airport Fee" value={formatPence(fare.airportPence)} /> : null}
                {fare ? <Row label="Booking Fee" value={formatPence(fare.bookingPence ?? 500)} /> : null}
              </dl>
              <p className="mt-4 text-2xl font-semibold">{fare ? formatPence(fare.farePence) : "Fare appears here"}</p>
              <p className="mt-2 text-sm text-muted">This fare stays fixed after you book.</p>
              {error ? <p className="mt-3 text-sm text-danger" role="alert">{error}</p> : null}
              <Button type="button" className="mt-4 w-full" disabled={!fare?.available || quoteQuery.isFetching} onClick={continueToPayment}>
                Continue to Payment
              </Button>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}

function canSearchAddress(value: string) {
  const compact = value.toUpperCase().replace(/\s+/g, "");
  if (/^[A-Z]{1,2}\d/.test(compact)) return compact.length >= 2;
  return value.trim().length >= 5;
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
  const width = id === "xxl" ? 92 : id === "xl" ? 84 : id === "large" ? 76 : 68;
  return (
    <svg viewBox="0 0 120 48" className="h-12 w-auto" aria-hidden="true">
      <rect x="8" y="18" width={width} height="16" rx="6" className="fill-primary" />
      <path d={id === "xxl" || id === "xl" ? "M18 18l10-8h42l8 8" : "M22 18l12-9h28l8 9"} className="fill-foreground" />
      <circle cx="28" cy="36" r="5" className="fill-foreground" />
      <circle cx={width - 6} cy="36" r="5" className="fill-foreground" />
    </svg>
  );
}
