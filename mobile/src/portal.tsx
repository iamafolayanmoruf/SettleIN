import * as Linking from "expo-linking";
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useMemo, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { api, money } from "./api";
import { airports, guides, localFields, services } from "./catalog";
import { SITE_URL } from "./config";
import { supabase } from "./session";
import { colors } from "./theme";
import { Busy, Button, Card, Chip, Field, Heading, Muted, Pill, Screen, Skeleton, Title } from "./ui";

export type Me = {
  user: { id: string; email: string; emailVerified: boolean; firstName: string; lastName: string; phone: string; avatarUrl: string; verificationStatus: string; partnerVerified: boolean; city: string; postcode: string };
  admin: boolean;
};

type RequestRow = { id: string; title: string; summary: string; status: string; kind: string; createdAt: string; adminReply?: string; messages?: { id: string; role: string; name: string; body: string }[] };
type Notice = { id: string; title: string; body: string; preview?: string; read: boolean; href: string; createdAt: string; category?: string };
type Payment = { id: string; service?: string; status: string; amountPence?: number; reference?: string; createdAt?: string };
type Route = { name: string; id?: string };

const REMEMBER = "settlingin.remember";
const BIOMETRIC = "settlingin.biometric";

function greeting() {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/London" }).format(new Date()));
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function when(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function Portal({ me, onSignedOut, onRefreshMe }: { me: Me; onSignedOut: () => void; onRefreshMe: () => Promise<void> }) {
  const [tab, setTab] = useState("home");
  const [stack, setStack] = useState<Route[]>([]);
  const route = stack[stack.length - 1];

  function open(name: string, id?: string) {
    setStack((current) => [...current, { name, id }]);
  }
  function back() {
    setStack((current) => current.slice(0, -1));
  }
  function goTab(next: string) {
    setTab(next);
    setStack([]);
  }

  return (
    <View style={styles.shell}>
      <View style={styles.appbar}>
        {route ? <Pressable onPress={back}><Text style={styles.back}>Back</Text></Pressable> : <Text style={styles.brand}>SettlingIN</Text>}
        <Pressable onPress={() => open("search")}><Text style={styles.back}>Search</Text></Pressable>
      </View>
      <View style={{ flex: 1 }}>
        {route ? <StackScreen route={route} me={me} open={open} back={back} onSignedOut={onSignedOut} onRefreshMe={onRefreshMe} /> : null}
        {!route && tab === "home" ? <Home me={me} open={open} /> : null}
        {!route && tab === "bookings" ? <Bookings open={open} /> : null}
        {!route && tab === "services" ? <Services open={open} /> : null}
        {!route && tab === "alerts" ? <Alerts open={open} /> : null}
        {!route && tab === "profile" ? <Profile me={me} open={open} onSignedOut={onSignedOut} /> : null}
      </View>
      <View style={styles.tabs}>
        {[["home", "Home"], ["bookings", "Bookings"], ["services", "Services"], ["alerts", "Alerts"], ["profile", "Profile"]].map(([id, label]) => (
          <Pressable key={id} onPress={() => goTab(id)} style={styles.tab}>
            <Text style={[styles.tabText, tab === id && !route ? styles.tabOn : null]}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function StackScreen({ route, me, open, back, onSignedOut, onRefreshMe }: { route: Route; me: Me; open: (name: string, id?: string) => void; back: () => void; onSignedOut: () => void; onRefreshMe: () => Promise<void> }) {
  if (route.name === "service") return <ServiceFlow id={route.id || ""} me={me} open={open} back={back} />;
  if (route.name === "request") return <RequestDetail id={route.id || ""} open={open} />;
  if (route.name === "trip") return <TripDetail id={route.id || ""} me={me} />;
  if (route.name === "guide") return <GuideReader slug={route.id || ""} />;
  if (route.name === "payments") return <Payments />;
  if (route.name === "help") return <Help />;
  if (route.name === "settings") return <Settings me={me} open={open} onSignedOut={onSignedOut} onRefreshMe={onRefreshMe} />;
  if (route.name === "edit") return <EditProfile me={me} onSaved={onRefreshMe} />;
  if (route.name === "search") return <Search open={open} />;
  if (route.name === "knowledge") return <Knowledge open={open} />;
  if (route.name === "assistant") return <Assistant me={me} />;
  if (route.name === "reviews") return <Reviews />;
  return <Muted>That screen is not available.</Muted>;
}

function Home({ me, open }: { me: Me; open: (name: string, id?: string) => void }) {
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const name = me.user.firstName || "there";

  async function load() {
    setLoading(true);
    const [requestBody, noticeBody] = await Promise.all([
      api<{ requests: RequestRow[] }>("/api/requests").catch(() => ({ requests: [] })),
      api<{ notifications: Notice[] }>("/api/notifications").catch(() => ({ notifications: [] })),
    ]);
    setRequests(requestBody.requests ?? []);
    setNotices(noticeBody.notifications ?? []);
    setLoading(false);
  }

  useEffect(() => { void load(); }, []);

  const openRows = requests.filter((item) => !["closed", "completed", "cancelled", "Trip Completed"].includes(item.status));

  return (
    <Screen refreshing={loading} onRefresh={() => void load()}>
      <View style={styles.heroTop}>
        <View style={styles.avatar}>{me.user.avatarUrl ? <Image source={{ uri: me.user.avatarUrl }} style={styles.avatarImage} /> : <Text style={styles.avatarText}>{(me.user.firstName || "S").slice(0, 1)}</Text>}</View>
        <View style={{ flex: 1 }}>
          <Muted>{greeting()}</Muted>
          <Heading>{name}</Heading>
        </View>
        <Pressable onPress={() => open("settings")}><Pill label={me.user.emailVerified ? "Verified" : "Verify email"} tone={me.user.emailVerified ? "green" : "amber"} /></Pressable>
      </View>
      <View style={styles.banner}>
        <Text style={styles.bannerKicker}>YOUR JOURNEY, ONE STEP AT A TIME</Text>
        <Text style={styles.bannerTitle}>Let’s continue settling in the UK.</Text>
        <Pressable onPress={() => open("edit")}><Text style={styles.bannerLink}>Complete profile</Text></Pressable>
      </View>
      {loading ? <Skeleton /> : null}
      <Heading>Quick actions</Heading>
      <View style={styles.grid}>
        {services.slice(0, 6).map((service) => (
          <Pressable key={service.id} onPress={() => open(service.id === "assistant" ? "assistant" : "service", service.id)} style={[styles.tile, { backgroundColor: service.tint }]}>
            <Text style={styles.tileTitle}>{service.title}</Text>
            <Text style={styles.tileBody}>{service.body}</Text>
          </Pressable>
        ))}
      </View>
      <Heading>Current bookings</Heading>
      {openRows.slice(0, 3).map((item) => <BookingCard key={item.id} item={item} onPress={() => open(item.kind === "pickup" ? "trip" : "request", item.id)} />)}
      {openRows.length === 0 && !loading ? <Muted>No open bookings yet.</Muted> : null}
      <Heading>Recent activity</Heading>
      {requests.slice(0, 3).map((item) => <BookingCard key={`recent-${item.id}`} item={item} onPress={() => open(item.kind === "pickup" ? "trip" : "request", item.id)} />)}
      <Heading>Recommended services</Heading>
      {services.slice(6, 10).map((service) => (
        <Card key={service.id} onPress={() => open("service", service.id)}>
          <Text style={styles.cardTitle}>{service.title}</Text>
          <Muted>{service.body}</Muted>
        </Card>
      ))}
      <Heading>Latest updates</Heading>
      {notices.slice(0, 3).map((notice) => <Card key={notice.id}><Text style={styles.cardTitle}>{notice.title}</Text><Muted>{notice.preview || notice.body}</Muted></Card>)}
      <Card onPress={() => open("knowledge")}><Text style={styles.cardTitle}>Knowledge Centre</Text><Muted>Guides for everyday life in the UK.</Muted></Card>
      <Card onPress={() => open("help")}><Text style={styles.cardTitle}>Help Centre</Text><Muted>Support tickets, FAQs, and contact.</Muted></Card>
      <Card onPress={() => open("assistant")}><Text style={styles.cardTitle}>SettlingAI</Text><Muted>Ask anything about settling in the UK.</Muted></Card>
    </Screen>
  );
}

function BookingCard({ item, onPress }: { item: RequestRow; onPress: () => void }) {
  return (
    <Card onPress={onPress}>
      <View style={styles.row}>
        <Text style={styles.cardTitle}>{item.title || item.kind}</Text>
        <Pill label={item.status.replaceAll("_", " ")} />
      </View>
      <Muted>{item.summary}</Muted>
      <Muted>{when(item.createdAt)} · {item.id}</Muted>
      <Text style={styles.link}>View details</Text>
    </Card>
  );
}

function Bookings({ open }: { open: (name: string, id?: string) => void }) {
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  async function load() {
    setLoading(true);
    const body = await api<{ requests: RequestRow[] }>("/api/requests").catch(() => ({ requests: [] }));
    setRequests(body.requests ?? []);
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);
  return (
    <Screen refreshing={loading} onRefresh={() => void load()}>
      <Title>Bookings</Title>
      <Muted>Every request and airport pickup stays in step with the website.</Muted>
      {loading ? <Skeleton /> : null}
      {requests.map((item) => <BookingCard key={item.id} item={item} onPress={() => open(item.kind === "pickup" ? "trip" : "request", item.id)} />)}
      {!loading && requests.length === 0 ? <Muted>No bookings yet.</Muted> : null}
    </Screen>
  );
}

function Services({ open }: { open: (name: string, id?: string) => void }) {
  return (
    <Screen>
      <Title>Services</Title>
      <Muted>The same SettlingIN services, laid out for your phone.</Muted>
      {services.map((service) => (
        <Card key={service.id} onPress={() => open(service.id === "assistant" ? "assistant" : "service", service.id)}>
          <View style={[styles.swatch, { backgroundColor: service.tint }]} />
          <Text style={styles.cardTitle}>{service.title}</Text>
          <Muted>{service.body}</Muted>
        </Card>
      ))}
    </Screen>
  );
}

function Alerts({ open }: { open: (name: string, id?: string) => void }) {
  const [items, setItems] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  async function load() {
    setLoading(true);
    const body = await api<{ notifications: Notice[] }>("/api/notifications").catch(() => ({ notifications: [] }));
    setItems(body.notifications ?? []);
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);
  const groups = useMemo(() => {
    const map = new Map<string, Notice[]>();
    for (const item of items) {
      const key = item.read ? "Read" : "Unread";
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return [...map.entries()];
  }, [items]);
  return (
    <Screen refreshing={loading} onRefresh={() => void load()}>
      <Title>Notifications</Title>
      <Button label="Mark all as read" tone="ghost" onPress={() => void api("/api/notifications", { method: "POST", body: JSON.stringify({ action: "read-all" }) }).then(load)} />
      {groups.map(([label, rows]) => (
        <View key={label} style={{ gap: 10 }}>
          <Heading>{label}</Heading>
          {rows.map((item) => (
            <Card key={item.id} onPress={() => {
              if (!item.read) void api("/api/notifications", { method: "POST", body: JSON.stringify({ action: "read", id: item.id }) }).then(load);
              if (item.href.includes("airport-pickup")) open("trip", item.href.split("/").pop());
            }}>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Muted>{item.body}</Muted>
              <Muted>{when(item.createdAt)}</Muted>
            </Card>
          ))}
        </View>
      ))}
      {!loading && items.length === 0 ? <Muted>You’re up to date.</Muted> : null}
    </Screen>
  );
}

function Profile({ me, open, onSignedOut }: { me: Me; open: (name: string, id?: string) => void; onSignedOut: () => void }) {
  return (
    <Screen>
      <View style={styles.heroTop}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{(me.user.firstName || "S").slice(0, 1)}</Text></View>
        <View style={{ flex: 1 }}>
          <Heading>{[me.user.firstName, me.user.lastName].filter(Boolean).join(" ") || "Your profile"}</Heading>
          <Muted>{me.user.email}</Muted>
        </View>
      </View>
      <Pill label={me.user.emailVerified ? "Email verified" : "Email not verified"} tone={me.user.emailVerified ? "green" : "amber"} />
      <Card><Text style={styles.cardTitle}>Personal details</Text><Muted>{me.user.phone || "No phone saved"}</Muted><Muted>{[me.user.city, me.user.postcode].filter(Boolean).join(" · ") || "No address saved"}</Muted></Card>
      <Button label="Edit profile" onPress={() => open("edit")} />
      <Button label="Payments and receipts" tone="ghost" onPress={() => open("payments")} />
      <Button label="Reviews" tone="ghost" onPress={() => open("reviews")} />
      <Button label="Settings" tone="ghost" onPress={() => open("settings")} />
      <Button label="Help Centre" tone="ghost" onPress={() => open("help")} />
      <Button label="Log out" tone="danger" onPress={() => { void supabase.auth.signOut().then(onSignedOut); }} />
    </Screen>
  );
}

function ServiceFlow({ id, me, open, back }: { id: string; me: Me; open: (name: string, id?: string) => void; back: () => void }) {
  if (id === "pickup") return <PickupFlow me={me} open={open} />;
  if (id === "accommodation") return <AccommodationForm me={me} back={back} />;
  if (id === "assistance") return <AssistanceForm me={me} back={back} />;
  if (id === "driving") return <DrivingForm back={back} />;
  if (id === "skills") return <SkillsForm back={back} />;
  if (id === "it") return <ItForm back={back} />;
  if (id === "translation") return <DocumentForm back={back} />;
  if (id === "cv") return <CvForm back={back} />;
  if (id === "sponsorship") return <Sponsorship />;
  if (id === "job") return <JobSupport />;
  if (localFields[id]) return <LocalForm slug={id} back={back} />;
  return <Screen><Muted>This service is not available.</Muted></Screen>;
}

function LocalForm({ slug, back }: { slug: string; back: () => void }) {
  const fields = localFields[slug] ?? [];
  const [values, setValues] = useState<Record<string, string>>({});
  const [step, setStep] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const field = fields[step];
  async function submit() {
    setBusy(true);
    setMessage("");
    try {
      const body = await api<{ message?: string }>("/api/local-services/requests", { method: "POST", body: JSON.stringify({ service: slug, fields: values }) });
      setMessage(body.message || "Request received.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The request could not be sent.");
    }
    setBusy(false);
  }
  if (!field) {
    return (
      <Screen>
        <Title>Review</Title>
        {fields.map((item) => <Card key={item.key}><Muted>{item.label}</Muted><Text style={styles.cardTitle}>{values[item.key] || "—"}</Text></Card>)}
        {message ? <Muted>{message}</Muted> : null}
        <Busy show={busy} />
        <Button label="Send request" onPress={() => void submit()} disabled={busy} />
        <Button label="Back" tone="ghost" onPress={() => setStep(fields.length - 1)} />
      </Screen>
    );
  }
  return (
    <Screen>
      <Muted>Step {step + 1} of {fields.length + 1}</Muted>
      <Title>{field.label}</Title>
      {field.options ? <View style={styles.wrap}>{field.options.map((option) => <Chip key={option} label={option} selected={values[field.key] === option} onPress={() => setValues((current) => ({ ...current, [field.key]: option }))} />)}</View> : <Field label={field.label} value={values[field.key] || ""} onChange={(value) => setValues((current) => ({ ...current, [field.key]: value }))} multiline={field.key === "notes"} />}
      <Button label="Continue" onPress={() => setStep(step + 1)} />
      {step > 0 ? <Button label="Back" tone="ghost" onPress={() => setStep(step - 1)} /> : <Button label="Cancel" tone="ghost" onPress={back} />}
    </Screen>
  );
}

function PickupFlow({ me, open }: { me: Me; open: (name: string, id?: string) => void }) {
  const [step, setStep] = useState(0);
  const [airportId, setAirportId] = useState("LHR");
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<{ id: string; label: string }[]>([]);
  const [destinationId, setDestinationId] = useState("");
  const [destinationLabel, setDestinationLabel] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("12:00");
  const [passengers, setPassengers] = useState("1");
  const [bags, setBags] = useState("1");
  const [country, setCountry] = useState("United Kingdom");
  const [phone, setPhone] = useState(me.user.phone);
  const [fares, setFares] = useState<{ vehicleId: string; farePence: number; available: boolean }[]>([]);
  const [vehicleId, setVehicleId] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (query.trim().length < 3) return;
    const timer = setTimeout(() => {
      void api<{ suggestions?: { id: string; label: string }[] }>(`/api/pickup/places?q=${encodeURIComponent(query)}`).then((body) => setSuggestions(body.suggestions ?? [])).catch(() => setSuggestions([]));
    }, 350);
    return () => clearTimeout(timer);
  }, [query]);

  async function quote() {
    setBusy(true);
    setMessage("");
    try {
      const body = await api<{ quote: { fares: { vehicleId: string; farePence: number; available: boolean }[] } }>("/api/pickup/quote", { method: "POST", body: JSON.stringify({ airportId, destinationId, arrivalDate: date, arrivalTime: time, passengers: Number(passengers), largeBags: Number(bags), cabinBags: 0 }) });
      setFares(body.quote.fares);
      const first = body.quote.fares.find((fare) => fare.available);
      if (first) setVehicleId(first.vehicleId);
      setStep(3);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We could not price that route.");
    }
    setBusy(false);
  }

  async function pay() {
    setBusy(true);
    setMessage("");
    try {
      const fare = fares.find((item) => item.vehicleId === vehicleId);
      const checkout = await api<{ url?: string; holdId?: string }>("/api/pickup/payments/checkout", { method: "POST", body: JSON.stringify({ draft: {
        airportId, destinationId, arrivalDate: date, arrivalTime: time, passengers: Number(passengers), largeBags: Number(bags), cabinBags: 0, vehicleId, addonIds: [],
        passenger: { firstName: me.user.firstName || "Guest", lastName: me.user.lastName || me.user.firstName || "Guest", email: me.user.email, phone },
        departureCountry: country, childSeat: false, assistance: false, notes: "",
      } }) });
      if (checkout.url) await WebBrowser.openBrowserAsync(checkout.url);
      if (checkout.holdId) open("trip", checkout.holdId);
      if (!checkout.url) setMessage(fare ? `Fare ${money(fare.farePence)}. Payment could not be started.` : "Payment could not be started.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Payment could not be started.");
    }
    setBusy(false);
  }

  return (
    <Screen>
      <Muted>Step {step + 1} of 5</Muted>
      {step === 0 ? <><Title>Choose airport</Title><View style={styles.wrap}>{airports.map(([id, label]) => <Chip key={id} label={label} selected={airportId === id} onPress={() => setAirportId(id)} />)}</View><Button label="Continue" onPress={() => setStep(1)} /></> : null}
      {step === 1 ? <><Title>Destination</Title><Field label="Address or postcode" value={query} onChange={setQuery} /><Button label="Use typed address" tone="ghost" onPress={() => void api<{ destination?: { id: string; label?: string; address?: string } }>(`/api/pickup/place?address=${encodeURIComponent(query)}&city=${encodeURIComponent(query)}&postcode=${encodeURIComponent(query)}`).then((body) => { if (body.destination) { setDestinationId(body.destination.id); setDestinationLabel(body.destination.address || body.destination.label || query); } })} />{suggestions.map((item) => <Card key={item.id} onPress={() => { setDestinationId(item.id); setDestinationLabel(item.label); setQuery(item.label); }}><Text>{item.label}</Text></Card>)}{destinationLabel ? <Muted>{destinationLabel}</Muted> : null}<Button label="Continue" onPress={() => setStep(2)} disabled={!destinationId} /><Button label="Back" tone="ghost" onPress={() => setStep(0)} /></> : null}
      {step === 2 ? <><Title>Arrival</Title><Field label="Arrival date" value={date} onChange={setDate} placeholder="YYYY-MM-DD" /><Field label="Arrival time" value={time} onChange={setTime} placeholder="HH:MM" /><Field label="Passengers" value={passengers} onChange={setPassengers} keyboard="numeric" /><Field label="Large bags" value={bags} onChange={setBags} keyboard="numeric" /><Field label="Flying from" value={country} onChange={setCountry} /><Field label="Phone" value={phone} onChange={setPhone} keyboard="phone-pad" />{message ? <Muted>{message}</Muted> : null}<Busy show={busy} /><Button label="See vehicles" onPress={() => void quote()} /><Button label="Back" tone="ghost" onPress={() => setStep(1)} /></> : null}
      {step === 3 ? <><Title>Vehicle</Title>{fares.map((fare) => <Card key={fare.vehicleId} onPress={() => fare.available && setVehicleId(fare.vehicleId)}><Text style={styles.cardTitle}>{fare.vehicleId}</Text><Muted>{fare.available ? money(fare.farePence) : "Not available for this trip"}</Muted>{vehicleId === fare.vehicleId ? <Pill label="Selected" /> : null}</Card>)}<Button label="Review" onPress={() => setStep(4)} disabled={!vehicleId} /><Button label="Back" tone="ghost" onPress={() => setStep(2)} /></> : null}
      {step === 4 ? <><Title>Review and pay</Title><Card><Muted>{airports.find((item) => item[0] === airportId)?.[1]}</Muted><Text style={styles.cardTitle}>{destinationLabel}</Text><Muted>{date} · {time}</Muted><Muted>{money(fares.find((item) => item.vehicleId === vehicleId)?.farePence || 0)}</Muted></Card>{message ? <Muted>{message}</Muted> : null}<Busy show={busy} /><Button label="Pay" onPress={() => void pay()} /><Button label="Back" tone="ghost" onPress={() => setStep(3)} /></> : null}
    </Screen>
  );
}

function AccommodationForm({ me, back }: { me: Me; back: () => void }) {
  const [form, setForm] = useState({ city: me.user.city, area: "", postcodeDistrict: me.user.postcode, accommodationType: "Studio Apartment", budget: "£700 – £900", moveInDate: "", stayLength: "3–6 Months", occupants: "1", furnished: "No Preference", notes: "" });
  const [message, setMessage] = useState("");
  const set = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  return (
    <Screen>
      <Title>Accommodation</Title>
      <Field label="City" value={form.city} onChange={(value) => set("city", value)} />
      <Field label="Area" value={form.area} onChange={(value) => set("area", value)} />
      <Field label="Postcode or district" value={form.postcodeDistrict} onChange={(value) => set("postcodeDistrict", value)} />
      <Field label="Move-in date" value={form.moveInDate} onChange={(value) => set("moveInDate", value)} placeholder="YYYY-MM-DD" />
      <Field label="Notes" value={form.notes} onChange={(value) => set("notes", value)} multiline />
      {message ? <Muted>{message}</Muted> : null}
      <Button label="Send request" onPress={() => void api("/api/accommodation/requests", { method: "POST", body: JSON.stringify({ fullName: `${me.user.firstName} ${me.user.lastName}`.trim(), email: me.user.email, phone: me.user.phone || "000000", ...form, billsIncluded: false, student: false, university: "", pets: "no", parking: "no", accessibility: "", notes: form.notes }) }).then(() => setMessage("Request received.")).catch((error: Error) => setMessage(error.message))} />
      <Button label="Back" tone="ghost" onPress={back} />
    </Screen>
  );
}

function AssistanceForm({ me, back }: { me: Me; back: () => void }) {
  const [city, setCity] = useState(me.user.city);
  const [address, setAddress] = useState("");
  const [date, setDate] = useState("");
  const [phone, setPhone] = useState(me.user.phone);
  const [task, setTask] = useState("");
  const [message, setMessage] = useState("");
  return (
    <Screen>
      <Title>Personal Assistant</Title>
      <Field label="City" value={city} onChange={setCity} />
      <Field label="Address" value={address} onChange={setAddress} />
      <Field label="Preferred date" value={date} onChange={setDate} placeholder="YYYY-MM-DD" />
      <Field label="Phone" value={phone} onChange={setPhone} keyboard="phone-pad" />
      <Field label="What do you need help with?" value={task} onChange={setTask} multiline />
      {message ? <Muted>{message}</Muted> : null}
      <Button label="Send request" onPress={() => void api<{ message?: string }>("/api/assistance/bookings", { method: "POST", body: JSON.stringify({ city, address, preferredDate: date, phone, taskDescription: task, source: "request" }) }).then((body) => setMessage(body.message || "Request received.")).catch((error: Error) => setMessage(error.message))} />
      <Button label="Back" tone="ghost" onPress={back} />
    </Screen>
  );
}

function DrivingForm({ back }: { back: () => void }) {
  const [city, setCity] = useState("");
  const [postcode, setPostcode] = useState("");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  return (
    <Screen>
      <Title>Driving lessons</Title>
      <Field label="City" value={city} onChange={setCity} />
      <Field label="Postcode" value={postcode} onChange={setPostcode} />
      <Field label="Notes" value={notes} onChange={setNotes} multiline />
      {message ? <Muted>{message}</Muted> : null}
      <Button label="Send request" onPress={() => void api<{ message?: string }>("/api/driving-lessons", { method: "POST", body: JSON.stringify({ city, postcode, days: ["Weekdays"], times: ["Daytime"], transmission: "Manual", lessonCount: "10", notes }) }).then((body) => setMessage(body.message || "Request received.")).catch((error: Error) => setMessage(error.message))} />
      <Button label="Back" tone="ghost" onPress={back} />
    </Screen>
  );
}

function SkillsForm({ back }: { back: () => void }) {
  const [values, setValues] = useState({ profession: "", experienceCountry: "United Kingdom", experienceYears: "1–3 Years", goal: "Learn a completely new skill", skill: "", method: "No Preference", schedule: "Flexible Learning", duration: "3–6 Months", qualification: "No Preference" });
  const [message, setMessage] = useState("");
  const set = (key: keyof typeof values, value: string) => setValues((current) => ({ ...current, [key]: value }));
  return (
    <Screen>
      <Title>Skills development</Title>
      <Field label="Profession" value={values.profession} onChange={(value) => set("profession", value)} />
      <Field label="Skill" value={values.skill} onChange={(value) => set("skill", value)} />
      {message ? <Muted>{message}</Muted> : null}
      <Button label="Send request" onPress={() => void api<{ message?: string }>("/api/skills/requests", { method: "POST", body: JSON.stringify(values) }).then((body) => setMessage(body.message || "Request received.")).catch((error: Error) => setMessage(error.message))} />
      <Button label="Back" tone="ghost" onPress={back} />
    </Screen>
  );
}

function ItForm({ back }: { back: () => void }) {
  const [model, setModel] = useState("");
  const [system, setSystem] = useState("");
  const [age, setAge] = useState("");
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState("");
  return (
    <Screen>
      <Title>Remote IT support</Title>
      <Field label="Device model" value={model} onChange={setModel} />
      <Field label="Operating system" value={system} onChange={setSystem} />
      <Field label="Device age" value={age} onChange={setAge} />
      <Field label="Describe the issue" value={description} onChange={setDescription} multiline />
      {message ? <Muted>{message}</Muted> : null}
      <Button label="Send request" onPress={() => void api<{ reference?: string }>("/api/it-support/requests", { method: "POST", body: JSON.stringify({ deviceType: "Windows Laptop", deviceBrand: "Other", deviceModel: model, operatingSystem: system, deviceAge: age, supportTypes: ["General troubleshooting"], softwareItems: [], trainingItems: [], otherIssue: description, description, supportMethod: "AnyDesk" }) }).then((body) => setMessage(body.reference ? `Request ${body.reference} received.` : "Request received.")).catch((error: Error) => setMessage(error.message))} />
      <Button label="Back" tone="ghost" onPress={back} />
    </Screen>
  );
}

function DocumentForm({ back }: { back: () => void }) {
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [message, setMessage] = useState("");
  return (
    <Screen>
      <Title>Document translation</Title>
      <Field label="Document title" value={title} onChange={setTitle} />
      <Field label="Instructions" value={instructions} onChange={setInstructions} multiline />
      {message ? <Muted>{message}</Muted> : null}
      <Button label="Send request" onPress={() => void api<{ id?: string }>("/api/documents/requests", { method: "POST", body: JSON.stringify({ serviceType: "translate", documentType: "Other", documentTitle: title, originalLanguage: "French", targetLanguage: "English", instructions }) }).then(() => setMessage("Request received.")).catch((error: Error) => setMessage(error.message))} />
      <Button label="Back" tone="ghost" onPress={back} />
    </Screen>
  );
}

function CvForm({ back }: { back: () => void }) {
  const [jobTitle, setJobTitle] = useState("");
  const [role, setRole] = useState("");
  const [profile, setProfile] = useState("");
  const [company, setCompany] = useState("");
  const [qualification, setQualification] = useState("");
  const [institution, setInstitution] = useState("");
  const [skills, setSkills] = useState("");
  const [message, setMessage] = useState("");
  async function submit() {
    const form = new FormData();
    form.append("option", "new_cv");
    form.append("jobTitle", jobTitle);
    form.append("questionnaire", JSON.stringify({ roleDescription: role, personalProfile: profile, jobs: [{ jobTitle, companyName: company, country: "United Kingdom", startDate: "", endDate: "", responsibilities: role, achievements: "" }], education: [{ qualification, institution, country: "United Kingdom", graduationYear: "" }], skills }));
    try {
      await api("/api/cv/requests", { method: "POST", body: form });
      setMessage("CV request received.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The CV request could not be sent.");
    }
  }
  return (
    <Screen>
      <Title>UK CV Assistant</Title>
      <Field label="Job title" value={jobTitle} onChange={setJobTitle} />
      <Field label="Role you want" value={role} onChange={setRole} multiline />
      <Field label="About you" value={profile} onChange={setProfile} multiline />
      <Field label="Most recent company" value={company} onChange={setCompany} />
      <Field label="Qualification" value={qualification} onChange={setQualification} />
      <Field label="Institution" value={institution} onChange={setInstitution} />
      <Field label="Skills" value={skills} onChange={setSkills} />
      {message ? <Muted>{message}</Muted> : null}
      <Button label="Send request" onPress={() => void submit()} />
      <Button label="Back" tone="ghost" onPress={back} />
    </Screen>
  );
}

function Sponsorship() {
  const [body, setBody] = useState<{ priceLabel?: string; updates?: { id: string; title: string; body: string }[]; unlocked?: boolean } | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => { void api<typeof body>("/api/sponsorship").then(setBody).catch((error: Error) => setMessage(error.message)); }, []);
  return (
    <Screen>
      <Title>Sponsorship Update</Title>
      {body?.priceLabel ? <Muted>{body.priceLabel}</Muted> : null}
      {(body?.updates ?? []).map((item) => <Card key={item.id}><Text style={styles.cardTitle}>{item.title}</Text><Muted>{item.body}</Muted></Card>)}
      {message ? <Muted>{message}</Muted> : null}
      <Button label="Continue to payment" onPress={() => void api<{ url?: string }>("/api/sponsorship/checkout", { method: "POST", body: JSON.stringify({}) }).then(async (result) => { if (result.url) await WebBrowser.openBrowserAsync(result.url); }).catch((error: Error) => setMessage(error.message))} />
    </Screen>
  );
}

function JobSupport() {
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  useEffect(() => { void api<{ saved?: string[] }>("/api/recruitment/activity").then((body) => setSaved(body.saved ?? [])).catch(() => undefined); }, []);
  return (
    <Screen>
      <Title>Job Support</Title>
      <Field label="Role or city" value={query} onChange={setQuery} />
      <Button label="Save this search" onPress={() => void api("/api/recruitment/activity", { method: "PUT", body: JSON.stringify({ searches: [query], saved }) }).then(() => setMessage("Search saved.")).catch((error: Error) => setMessage(error.message))} />
      {saved.map((item) => <Card key={item}><Text>{item}</Text></Card>)}
      {message ? <Muted>{message}</Muted> : null}
    </Screen>
  );
}

function RequestDetail({ id, open }: { id: string; open: (name: string, id?: string) => void }) {
  const [detail, setDetail] = useState<RequestRow | null>(null);
  const [reply, setReply] = useState("");
  const [message, setMessage] = useState("");
  async function load() {
    const body = await api<{ request?: RequestRow } & RequestRow>(`/api/requests/${id}`);
    setDetail(body.request ?? body);
  }
  useEffect(() => { void load().catch((error: Error) => setMessage(error.message)); }, [id]);
  if (!detail) return <Screen><Busy show /><Muted>{message}</Muted></Screen>;
  return (
    <Screen>
      <Title>{detail.title}</Title>
      <Pill label={detail.status} />
      <Muted>{detail.summary}</Muted>
      <Muted>{detail.id}</Muted>
      {(detail.messages ?? []).map((item) => <Card key={item.id}><Muted>{item.name}</Muted><Text>{item.body}</Text></Card>)}
      {detail.adminReply ? <Card><Muted>Support</Muted><Text>{detail.adminReply}</Text></Card> : null}
      <Field label="Message" value={reply} onChange={setReply} multiline />
      <Button label="Send" onPress={() => void api("/api/requests", { method: "POST", body: JSON.stringify({ id, message: reply }) }).then(() => { setReply(""); return load(); }).catch((error: Error) => setMessage(error.message))} />
      {detail.kind === "pickup" ? <Button label="Open trip" tone="ghost" onPress={() => open("trip", id)} /> : null}
      {message ? <Muted>{message}</Muted> : null}
    </Screen>
  );
}

function TripMap({ lat, lng }: { lat: number; lng: number }) {
  const [maps, setMaps] = useState<typeof import("react-native-maps") | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    try {
      setMaps(require("react-native-maps") as typeof import("react-native-maps"));
    } catch {
      setFailed(true);
    }
  }, []);
  if (failed || !maps) {
    return (
      <Card>
        <Muted>{failed ? "The live map could not open on this phone." : "Loading the trip map…"}</Muted>
        <Button label="Open in Maps" tone="ghost" onPress={() => void Linking.openURL(`https://maps.apple.com/?ll=${lat},${lng}`)} />
      </Card>
    );
  }
  const MapView = maps.default;
  const Marker = maps.Marker;
  return (
    <MapView style={styles.map} region={{ latitude: lat, longitude: lng, latitudeDelta: 0.08, longitudeDelta: 0.08 }}>
      <Marker coordinate={{ latitude: lat, longitude: lng }} />
    </MapView>
  );
}

function TripDetail({ id, me }: { id: string; me: Me }) {
  const [booking, setBooking] = useState<{ status?: string; reference?: string; totalPence?: number; destination?: { label?: string; lat?: number; lng?: number }; flight?: { airportLabel?: string }; driver?: { name?: string; phone?: string; registration?: string; model?: string } | null } | null>(null);
  const [live, setLive] = useState<{ lat?: number; lng?: number; etaMinutes?: number } | null>(null);
  useEffect(() => {
    void api<{ booking?: typeof booking }>(`/api/pickup/bookings/${id}`).then((body) => setBooking(body.booking ?? null)).catch(() => undefined);
    const timer = setInterval(() => {
      void api<{ driver?: { lat?: number; lng?: number }; etaMinutes?: number }>(`/api/pickup/bookings/${id}/live?email=${encodeURIComponent(me.user.email)}`).then((body) => setLive({ lat: body.driver?.lat, lng: body.driver?.lng, etaMinutes: body.etaMinutes })).catch(() => undefined);
    }, 8000);
    return () => clearInterval(timer);
  }, [id, me.user.email]);
  const lat = live?.lat ?? booking?.destination?.lat ?? 51.5;
  const lng = live?.lng ?? booking?.destination?.lng ?? -0.12;
  return (
    <Screen>
      <Title>Airport pickup</Title>
      <Pill label={booking?.status || "Loading"} />
      <Muted>{booking?.reference || id}</Muted>
      <Muted>{booking?.flight?.airportLabel} → {booking?.destination?.label}</Muted>
      {booking?.totalPence ? <Muted>{money(booking.totalPence)}</Muted> : null}
      <TripMap lat={lat} lng={lng} />
      {live?.etaMinutes ? <Muted>ETA {live.etaMinutes} min</Muted> : null}
      {booking?.driver ? <Card><Text style={styles.cardTitle}>{booking.driver.name}</Text><Muted>{booking.driver.model} · {booking.driver.registration}</Muted><Muted>{booking.driver.phone}</Muted></Card> : <Muted>A driver is assigned before you land.</Muted>}
    </Screen>
  );
}

function Payments() {
  const [payments, setPayments] = useState<Payment[]>([]);
  useEffect(() => { void api<{ payments: Payment[] }>("/api/payments").then((body) => setPayments(body.payments ?? [])).catch(() => setPayments([])); }, []);
  return (
    <Screen>
      <Title>Payments</Title>
      {payments.map((payment) => (
        <Card key={payment.id}>
          <Text style={styles.cardTitle}>{payment.service || "Payment"}</Text>
          <Pill label={payment.status} tone={payment.status === "paid" ? "green" : "amber"} />
          <Muted>{payment.amountPence ? money(payment.amountPence) : ""} {payment.reference || payment.id}</Muted>
          <Button label="Receipt" tone="ghost" onPress={() => void Linking.openURL(`${SITE_URL}/api/payments/receipt?id=${encodeURIComponent(payment.id)}`)} />
        </Card>
      ))}
      {payments.length === 0 ? <Muted>No payments yet.</Muted> : null}
    </Screen>
  );
}

function Help() {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [message, setMessage] = useState("");
  return (
    <Screen>
      <Title>Help Centre</Title>
      <Card><Text style={styles.cardTitle}>How do I book an airport pickup?</Text><Muted>Open Services, choose Airport Pickup, then follow the steps through to payment.</Muted></Card>
      <Card><Text style={styles.cardTitle}>Where are my requests?</Text><Muted>Open Bookings to see every request, its status, and the booking reference.</Muted></Card>
      <Field label="Subject" value={subject} onChange={setSubject} />
      <Field label="Message" value={body} onChange={setBody} multiline />
      {message ? <Muted>{message}</Muted> : null}
      <Button label="Send ticket" onPress={() => void api<{ message?: string }>("/api/support/tickets", { method: "POST", body: JSON.stringify({ subject, message: body }) }).then((result) => setMessage(result.message || "Ticket sent.")).catch((error: Error) => setMessage(error.message))} />
    </Screen>
  );
}

function Settings({ me, open, onSignedOut, onRefreshMe }: { me: Me; open: (name: string) => void; onSignedOut: () => void; onRefreshMe: () => Promise<void> }) {
  const [message, setMessage] = useState("");
  return (
    <Screen>
      <Title>Settings</Title>
      <Card onPress={() => open("edit")}><Text style={styles.cardTitle}>Account</Text><Muted>{me.user.email}</Muted></Card>
      <Card><Text style={styles.cardTitle}>Privacy</Text><Muted>Your account data stays on the same SettlingIN backend as the website.</Muted></Card>
      <Card><Text style={styles.cardTitle}>Notifications</Text><Muted>Booking and support updates appear in Alerts.</Muted></Card>
      <Card><Text style={styles.cardTitle}>Language</Text><Muted>English</Muted></Card>
      <Card onPress={() => void LocalAuthentication.authenticateAsync({ promptMessage: "Turn on device unlock" }).then((result) => { if (result.success) return SecureStore.setItemAsync(BIOMETRIC, "on"); }).then(() => setMessage("Face ID or fingerprint unlock is on for this phone."))}><Text style={styles.cardTitle}>Security</Text><Muted>Use Face ID, Touch ID, or fingerprint to unlock the app.</Muted></Card>
      <Card onPress={() => open("payments")}><Text style={styles.cardTitle}>Payments</Text><Muted>History, receipts, and invoices.</Muted></Card>
      <Card onPress={() => open("help")}><Text style={styles.cardTitle}>Support</Text><Muted>Help Centre and tickets.</Muted></Card>
      <Card><Text style={styles.cardTitle}>About</Text><Muted>SettlingIN helps newcomers settle in the UK.</Muted></Card>
      {message ? <Muted>{message}</Muted> : null}
      <Button label="Refresh profile" tone="ghost" onPress={() => void onRefreshMe()} />
      <Button label="Delete account" tone="danger" onPress={() => void api("/api/auth/account", { method: "DELETE" }).then(() => supabase.auth.signOut()).then(onSignedOut).catch((error: Error) => setMessage(error.message))} />
    </Screen>
  );
}

function EditProfile({ me, onSaved }: { me: Me; onSaved: () => Promise<void> }) {
  const [firstName, setFirstName] = useState(me.user.firstName);
  const [lastName, setLastName] = useState(me.user.lastName);
  const [phone, setPhone] = useState(me.user.phone);
  const [city, setCity] = useState(me.user.city);
  const [postcode, setPostcode] = useState(me.user.postcode);
  const [message, setMessage] = useState("");
  return (
    <Screen>
      <Title>Profile</Title>
      <Field label="First name" value={firstName} onChange={setFirstName} />
      <Field label="Last name" value={lastName} onChange={setLastName} />
      <Field label="Phone" value={phone} onChange={setPhone} keyboard="phone-pad" />
      <Field label="City" value={city} onChange={setCity} />
      <Field label="Postcode" value={postcode} onChange={setPostcode} />
      {message ? <Muted>{message}</Muted> : null}
      <Button label="Save" onPress={() => void (async () => { const { error } = await supabase.from("profiles").update({ first_name: firstName, last_name: lastName, phone, city, postcode }).eq("id", me.user.id); if (error) { setMessage(error.message); return; } await onSaved(); setMessage("Profile saved."); })()} />
    </Screen>
  );
}

function Search({ open }: { open: (name: string, id?: string) => void }) {
  const [query, setQuery] = useState("");
  const hits = services.filter((service) => `${service.title} ${service.body}`.toLowerCase().includes(query.toLowerCase()));
  const guideHits = guides.filter((guide) => `${guide.title} ${guide.body}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <Screen>
      <Title>Search</Title>
      <Field label="Search services and guides" value={query} onChange={setQuery} />
      <Heading>Suggested services</Heading>
      {(query ? hits : services.slice(0, 5)).map((service) => <Card key={service.id} onPress={() => open(service.id === "assistant" ? "assistant" : "service", service.id)}><Text style={styles.cardTitle}>{service.title}</Text></Card>)}
      <Heading>Guides</Heading>
      {(query ? guideHits : guides.slice(0, 4)).map((guide) => <Card key={guide.slug} onPress={() => open("guide", guide.slug)}><Text style={styles.cardTitle}>{guide.title}</Text><Muted>{guide.body}</Muted></Card>)}
    </Screen>
  );
}

function Knowledge({ open }: { open: (name: string, id?: string) => void }) {
  return (
    <Screen>
      <Title>Knowledge Centre</Title>
      {guides.map((guide) => <Card key={guide.slug} onPress={() => open("guide", guide.slug)}><Text style={styles.cardTitle}>{guide.title}</Text><Muted>{guide.body}</Muted></Card>)}
    </Screen>
  );
}

function GuideReader({ slug }: { slug: string }) {
  const [text, setText] = useState("");
  useEffect(() => {
    void fetch(`${SITE_URL}/knowledge/${slug}`).then((response) => response.text()).then((html) => {
      const stripped = html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      setText(stripped.slice(0, 4000));
    }).catch(() => setText("This guide could not be loaded."));
  }, [slug]);
  const guide = guides.find((item) => item.slug === slug);
  return <Screen><Title>{guide?.title || "Guide"}</Title><Muted>{text || "Loading guide…"}</Muted></Screen>;
}

function Assistant({ me }: { me: Me }) {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<{ role: "user" | "assistant"; content: string }[]>([]);
  const [busy, setBusy] = useState(false);
  async function ask() {
    const next = [...messages, { role: "user" as const, content: question }];
    setMessages(next);
    setQuestion("");
    setBusy(true);
    try {
      const { accessToken } = await import("./session");
      const token = await accessToken();
      const response = await fetch(`${SITE_URL}/api/assistant/chat`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ messages: next, profile: { city: me.user.city } }) });
      const raw = await response.text();
      const reply = raw.split("\n").filter((line) => line.startsWith("data: ")).map((line) => { try { return JSON.parse(line.slice(6)) as { type?: string; text?: string; message?: string }; } catch { return null; } }).filter(Boolean).map((item) => item?.text || "").join("") || (response.ok ? "I could not answer that just now." : "SettlingAI could not answer.");
      setMessages([...next, { role: "assistant", content: reply }]);
    } catch (error) {
      setMessages([...next, { role: "assistant", content: error instanceof Error ? error.message : "SettlingAI could not answer." }]);
    }
    setBusy(false);
  }
  return (
    <Screen>
      <Title>SettlingAI</Title>
      {messages.map((item, index) => <Card key={`${item.role}-${index}`}><Muted>{item.role === "user" ? "You" : "SettlingAI"}</Muted><Text>{item.content}</Text></Card>)}
      <Field label="Ask a question" value={question} onChange={setQuestion} multiline />
      <Busy show={busy} />
      <Button label="Send" onPress={() => void ask()} disabled={!question.trim() || busy} />
    </Screen>
  );
}

function Reviews() {
  const [bookingId, setBookingId] = useState("");
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState("");
  return (
    <Screen>
      <Title>Reviews</Title>
      <Muted>Leave a review for a completed airport pickup.</Muted>
      <Field label="Booking reference" value={bookingId} onChange={setBookingId} />
      <View style={styles.wrap}>{["1", "2", "3", "4", "5"].map((value) => <Chip key={value} label={`${value} star`} selected={rating === value} onPress={() => setRating(value)} />)}</View>
      <Field label="Review" value={comment} onChange={setComment} multiline />
      {message ? <Muted>{message}</Muted> : null}
      <Button label="Send review" onPress={() => void api("/api/pickup/review", { method: "POST", body: JSON.stringify({ bookingId, rating: Number(rating), comment }) }).then(() => setMessage("Review sent.")).catch((error: Error) => setMessage(error.message))} />
    </Screen>
  );
}

export function Welcome({ onStart }: { onStart: (mode: "login" | "register") => void }) {
  return (
    <Screen>
      <Image source={require("../assets/icon.png")} style={styles.logo} />
      <Title>SettlingIN</Title>
      <Muted>Everything you need to settle into life in the UK, in a native app that uses the same account as the website.</Muted>
      <Button label="Sign in" onPress={() => onStart("login")} />
      <Button label="Create account" tone="ghost" onPress={() => onStart("register")} />
    </Screen>
  );
}

export function AuthScreen({ mode, onMode, onSignedIn }: { mode: "login" | "register" | "forgot" | "verify" | "reset"; onMode: (mode: "login" | "register" | "forgot" | "verify" | "reset") => void; onSignedIn: () => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [remember, setRemember] = useState(true);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { void SecureStore.getItemAsync(REMEMBER).then((value) => { if (value) setEmail(value); }); }, []);

  async function submit() {
    setBusy(true);
    setMessage("");
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
        if (error) throw new Error(error.message);
        if (remember) await SecureStore.setItemAsync(REMEMBER, email.trim().toLowerCase());
        await onSignedIn();
      } else if (mode === "register") {
        const { error } = await supabase.auth.signUp({ email: email.trim().toLowerCase(), password, options: { data: { first_name: firstName, last_name: lastName, phone: `+44 ${phone.replace(/\D/g, "")}`, country_iso: "GB", account_type: "individual", marketing: false } } });
        if (error) throw new Error(error.message);
        setMessage("Check your email to confirm the account, then sign in.");
        onMode("verify");
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
        if (error) throw new Error(error.message);
        setMessage("If that email has an account, a reset link is on its way.");
      } else if (mode === "verify") {
        const { error } = await supabase.auth.resend({ type: "signup", email: email.trim().toLowerCase() });
        if (error) throw new Error(error.message);
        setMessage("Verification email sent.");
      } else {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw new Error(error.message);
        setMessage("Password updated. Sign in with the new password.");
        onMode("login");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "That did not work.");
    }
    setBusy(false);
  }

  async function google() {
    setBusy(true);
    const redirect = Linking.createURL("auth");
    const { data, error } = await supabase.auth.signInWithOAuth({ provider: "custom:google" as "google", options: { redirectTo: redirect, skipBrowserRedirect: true } });
    if (error || !data.url) {
      setMessage(error?.message || "Google sign-in could not start.");
      setBusy(false);
      return;
    }
    const result = await WebBrowser.openAuthSessionAsync(data.url, redirect);
    if (result.type === "success" && result.url) {
      const url = new URL(result.url);
      const code = url.searchParams.get("code");
      if (code) await supabase.auth.exchangeCodeForSession(code);
      await onSignedIn();
    }
    setBusy(false);
  }

  return (
    <Screen>
      <Title>{mode === "register" ? "Create account" : mode === "forgot" ? "Forgot password" : mode === "verify" ? "Confirm your email" : mode === "reset" ? "Reset password" : "Welcome back"}</Title>
      {mode === "register" ? <Field label="First name" value={firstName} onChange={setFirstName} /> : null}
      {mode === "register" ? <Field label="Last name" value={lastName} onChange={setLastName} /> : null}
      {mode === "register" ? <Field label="Phone" value={phone} onChange={setPhone} keyboard="phone-pad" /> : null}
      {mode !== "reset" ? <Field label="Email" value={email} onChange={setEmail} keyboard="email-address" /> : null}
      {mode === "login" || mode === "register" || mode === "reset" ? <Field label="Password" value={password} onChange={setPassword} secure /> : null}
      {mode === "login" ? <Pressable onPress={() => setRemember((value) => !value)}><Text style={styles.link}>{remember ? "Remember me is on" : "Remember me is off"}</Text></Pressable> : null}
      {message ? <Muted>{message}</Muted> : null}
      <Busy show={busy} />
      <Button label={mode === "login" ? "Sign in" : mode === "register" ? "Create account" : mode === "forgot" ? "Send reset link" : mode === "verify" ? "Resend email" : "Save password"} onPress={() => void submit()} disabled={busy} />
      {mode === "login" ? <Button label="Continue with Google" tone="ghost" onPress={() => void google()} /> : null}
      {mode === "login" ? <Button label="Forgot password" tone="ghost" onPress={() => onMode("forgot")} /> : null}
      {mode === "login" ? <Button label="Create an account" tone="ghost" onPress={() => onMode("register")} /> : null}
      {mode !== "login" ? <Button label="Back to sign in" tone="ghost" onPress={() => onMode("login")} /> : null}
    </Screen>
  );
}

export async function unlockIfNeeded() {
  const enabled = await SecureStore.getItemAsync(BIOMETRIC).catch(() => null);
  if (enabled !== "on") return true;
  const hardware = await LocalAuthentication.hasHardwareAsync();
  if (!hardware) return true;
  const result = await LocalAuthentication.authenticateAsync({ promptMessage: "Unlock SettlingIN" });
  return result.success;
}

const styles = StyleSheet.create({
  shell: { flex: 1, backgroundColor: colors.background },
  appbar: { minHeight: 56, paddingHorizontal: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border },
  brand: { fontSize: 20, fontWeight: "800", color: colors.foreground },
  back: { color: colors.primary, fontWeight: "700", fontSize: 16 },
  tabs: { flexDirection: "row", borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card, paddingBottom: 8, paddingTop: 8 },
  tab: { flex: 1, alignItems: "center", minHeight: 44, justifyContent: "center" },
  tabText: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  tabOn: { color: colors.primary },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.tint, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarImage: { width: 52, height: 52 },
  avatarText: { color: colors.primary, fontWeight: "800", fontSize: 20 },
  banner: { backgroundColor: "#2157cd", borderRadius: 20, padding: 18, gap: 8 },
  bannerKicker: { color: "#c9dbff", fontSize: 11, fontWeight: "700" },
  bannerTitle: { color: "#fff", fontSize: 22, fontWeight: "800" },
  bannerLink: { color: "#fff", fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: { width: "48%", minHeight: 96, borderRadius: 16, padding: 12, gap: 6 },
  tileTitle: { fontWeight: "700", color: colors.foreground },
  tileBody: { color: colors.muted, fontSize: 12 },
  cardTitle: { fontWeight: "700", color: colors.foreground, fontSize: 16 },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 8, alignItems: "center" },
  link: { color: colors.primary, fontWeight: "700" },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  swatch: { width: 36, height: 36, borderRadius: 12 },
  map: { height: 220, borderRadius: 18 },
  logo: { width: 72, height: 72, borderRadius: 18 },
});
