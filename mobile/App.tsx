import { StatusBar } from "expo-status-bar";
import * as ImagePicker from "expo-image-picker";
import * as Linking from "expo-linking";
import * as LocalAuthentication from "expo-local-authentication";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useMemo, useState } from "react";
import { Image, Platform, Pressable, SafeAreaView, Share, StyleSheet, Text, View } from "react-native";
import MapView, { Marker } from "react-native-maps";
import { api, money } from "./src/api";
import { APP_VARIANT, SITE_URL } from "./src/config";
import { currentFix, startTripTracking, stopTripTracking } from "./src/location";
import { supabase } from "./src/session";
import { colors } from "./src/theme";
import { Busy, Button, Card, Field, Muted, Screen, Tabs, Title } from "./src/ui";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: true, shouldShowBanner: true, shouldShowList: true }),
});

type Me = {
  user: { id: string; email: string; firstName: string; lastName: string; phone: string; accountType: string; verificationStatus: string; partnerVerified: boolean; city: string; postcode: string };
  admin: boolean;
};

type Job = { id: string; title: string; summary: string; status: string; mine: boolean; passenger?: string; phone?: string; airport?: string; city?: string; when?: string; farePence?: string; pickup?: { lat?: number; lng?: number; label?: string } | null; dropoff?: { lat?: number; lng?: number; label?: string } | null };
type Booking = { id: string; reference?: string; status: string; totalPence: number; flight?: { airportLabel?: string; arrivalDate?: string; arrivalTime?: string }; destination?: { label?: string }; driver?: { name?: string; phone?: string; registration?: string; model?: string } | null };
type Notice = { id: string; title: string; body: string; read: boolean };
type RequestRow = { id: string; title: string; summary: string; status: string; kind: string };

const airports = [
  ["LHR", "Heathrow"], ["LGW", "Gatwick"], ["STN", "Stansted"], ["LTN", "Luton"], ["MAN", "Manchester"], ["BHX", "Birmingham"], ["EDI", "Edinburgh"],
];

const services = [
  { slug: "removals", title: "Removals", fields: [["city", "City"], ["from", "Moving from"], ["to", "Moving to"], ["luggage", "Luggage"], ["van", "Van size"]] },
  { slug: "translation", title: "Document translation", fields: [["city", "City"], ["document", "Document type"], ["fromLanguage", "Translate from"], ["toLanguage", "Translate into"]] },
  { slug: "cleaning", title: "Cleaning", fields: [["city", "City"], ["property", "Property"], ["notes", "What needs cleaning"]] },
  { slug: "career-transition", title: "Career transition", fields: [["city", "City"], ["currentRole", "Current role"], ["targetRole", "Role you want"], ["help", "What do you need?"]] },
  { slug: "citizenship", title: "Citizenship preparation", fields: [["city", "City"], ["help", "What do you need?"]] },
];

export default function App() {
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [screen, setScreen] = useState("home");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function refreshMe() {
    const profile = await api<Me>("/api/mobile/me");
    setMe(profile);
    return profile;
  }

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session) {
        const biometric = await SecureStore.getItemAsync("settlingin.biometric");
        if (biometric === "on") {
          const hardware = await LocalAuthentication.hasHardwareAsync();
          if (hardware) {
            const result = await LocalAuthentication.authenticateAsync({ promptMessage: "Unlock SettlingIN" });
            if (!result.success) setLocked(true);
          }
        }
        await refreshMe().catch(() => setMe(null));
      }
      setReady(true);
    });
    const auth = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) setMe(null);
    });
    const sub = Linking.addEventListener("url", ({ url }) => {
      if (url.includes("payment")) setScreen("trips");
    });
    return () => {
      sub.remove();
      auth.data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!me) return;
    registerPush().catch(() => undefined);
  }, [me]);

  async function registerPush() {
    const permission = await Notifications.requestPermissionsAsync();
    if (permission.status !== "granted") return;
    const token = (await Notifications.getExpoPushTokenAsync()).data;
    await api("/api/mobile/push", { method: "POST", body: JSON.stringify({ token, platform: Platform.OS, app: APP_VARIANT }) });
  }

  if (!ready) return <SafeAreaView style={styles.boot}><Busy show /><Text>Opening SettlingIN</Text></SafeAreaView>;
  if (locked) {
    return (
      <SafeAreaView style={styles.boot}>
        <Title>SettlingIN</Title>
        <Button label="Unlock" onPress={async () => {
          const result = await LocalAuthentication.authenticateAsync({ promptMessage: "Unlock SettlingIN" });
          if (result.success) setLocked(false);
        }} />
      </SafeAreaView>
    );
  }
  if (!me) return <AuthScreen onSignedIn={async () => { await refreshMe(); setScreen("home"); }} />;

  const partnerApp = APP_VARIANT === "partner";
  const tabs = partnerApp
    ? [{ id: "home", label: "Jobs" }, { id: "earnings", label: "Earnings" }, { id: "alerts", label: "Alerts" }, { id: "me", label: "Me" }]
    : me.admin && screen.startsWith("admin")
      ? [{ id: "admin", label: "Admin" }, { id: "admin-bookings", label: "Bookings" }, { id: "admin-people", label: "People" }, { id: "admin-support", label: "Support" }]
      : [{ id: "home", label: "Home" }, { id: "trips", label: "Trips" }, { id: "book", label: "Book" }, { id: "alerts", label: "Alerts" }, { id: "me", label: "Me" }];

  return (
    <SafeAreaView style={styles.shell}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Image source={require("./assets/icon.png")} style={styles.logo} />
        <View style={{ flex: 1 }}>
          <Text style={styles.brand}>{partnerApp ? "SettlingIN Driver" : "SettlingIN"}</Text>
          <Text style={styles.hello}>{me.user.firstName || me.user.email}</Text>
        </View>
        {me.admin && !partnerApp ? <Pressable onPress={() => setScreen(screen.startsWith("admin") ? "home" : "admin")}><Text style={styles.link}>{screen.startsWith("admin") ? "User app" : "Admin"}</Text></Pressable> : null}
      </View>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      <View style={{ flex: 1 }}>
        {partnerApp ? <PartnerBody screen={screen} setScreen={setScreen} setMessage={setMessage} busy={busy} setBusy={setBusy} me={me} /> : screen.startsWith("admin") ? <AdminBody screen={screen} setMessage={setMessage} /> : <UserBody screen={screen} setScreen={setScreen} setMessage={setMessage} me={me} />}
      </View>
      <Tabs items={tabs} value={screen.startsWith("admin") ? screen : screen === "pickup" || screen === "service" || screen === "help" || screen === "support" || screen === "payments" || screen === "referral" || screen === "trip" ? "book" : screen} onChange={setScreen} />
    </SafeAreaView>
  );
}

function AuthScreen({ onSignedIn }: { onSignedIn: () => Promise<void> }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setMessage("");
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: { data: { first_name: firstName, last_name: lastName, phone: `+44 ${phone.replace(/\D/g, "")}`, country_iso: "GB", account_type: APP_VARIANT === "partner" ? "partner" : "individual", partner_role: APP_VARIANT === "partner" ? "airport_driver" : "", marketing: false } },
        });
        if (error) throw new Error(error.message);
        setMessage("Account created. Confirm the email if asked, then sign in.");
        setMode("login");
        setBusy(false);
        return;
      }
      await onSignedIn();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Sign in failed.");
    }
    setBusy(false);
  }

  return (
    <SafeAreaView style={styles.shell}>
      <Screen>
        <Image source={require("./assets/icon.png")} style={styles.hero} />
        <Title>{APP_VARIANT === "partner" ? "Driver sign in" : "Welcome back"}</Title>
        <Muted>Use the same SettlingIN account as the website.</Muted>
        {mode === "register" ? <Field label="First name" value={firstName} onChange={setFirstName} /> : null}
        {mode === "register" ? <Field label="Last name" value={lastName} onChange={setLastName} /> : null}
        {mode === "register" ? <Field label="Phone" value={phone} onChange={setPhone} keyboard="phone-pad" /> : null}
        <Field label="Email" value={email} onChange={setEmail} keyboard="email-address" />
        <Field label="Password" value={password} onChange={setPassword} secure />
        {message ? <Muted>{message}</Muted> : null}
        <Busy show={busy} />
        <Button label={mode === "login" ? "Sign in" : "Create account"} onPress={submit} disabled={busy} />
        <Button label={mode === "login" ? "Create an account" : "I already have an account"} tone="ghost" onPress={() => setMode(mode === "login" ? "register" : "login")} />
      </Screen>
    </SafeAreaView>
  );
}

function UserBody({ screen, setScreen, setMessage, me }: { screen: string; setScreen: (screen: string) => void; setMessage: (message: string) => void; me: Me }) {
  if (screen === "trips" || screen === "trip") return <TripsScreen setScreen={setScreen} setMessage={setMessage} email={me.user.email} />;
  if (screen === "book" || screen === "pickup") return <PickupScreen setMessage={setMessage} me={me} />;
  if (screen === "service") return <ServiceScreen setMessage={setMessage} />;
  if (screen === "alerts") return <AlertsScreen />;
  if (screen === "help") return <HelpScreen />;
  if (screen === "support") return <SupportScreen setMessage={setMessage} />;
  if (screen === "payments") return <PaymentsScreen />;
  if (screen === "referral") return <ReferralScreen me={me} />;
  if (screen === "me") return <ProfileScreen me={me} setScreen={setScreen} setMessage={setMessage} />;
  return (
    <Screen>
      <Title>Hello, {me.user.firstName || "there"}</Title>
      <Muted>Book services, track an airport pickup, and pick up where the website left off.</Muted>
      <Card><Text style={styles.cardTitle}>Airport pickup</Text><Muted>Quote, pay, and follow the driver on the map.</Muted><Button label="Book a pickup" onPress={() => setScreen("pickup")} /></Card>
      <Card><Text style={styles.cardTitle}>Other services</Text><Button label="Request a service" tone="ghost" onPress={() => setScreen("service")} /></Card>
      <Card><Text style={styles.cardTitle}>Payments and receipts</Text><Button label="Open payments" tone="ghost" onPress={() => setScreen("payments")} /></Card>
      <Card><Text style={styles.cardTitle}>Help Centre</Text><Button label="Ask a question" tone="ghost" onPress={() => setScreen("help")} /></Card>
      <Card><Text style={styles.cardTitle}>Support tickets</Text><Button label="Open a ticket" tone="ghost" onPress={() => setScreen("support")} /></Card>
      <Card><Text style={styles.cardTitle}>Referral programme</Text><Button label="Share SettlingIN" tone="ghost" onPress={() => setScreen("referral")} /></Card>
    </Screen>
  );
}

function PickupScreen({ setMessage, me }: { setMessage: (message: string) => void; me: Me }) {
  const [airportId, setAirportId] = useState("LHR");
  const [query, setQuery] = useState("");
  const [destinationId, setDestinationId] = useState("");
  const [destinationLabel, setDestinationLabel] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("12:00");
  const [country, setCountry] = useState("United Kingdom");
  const [vehicleId, setVehicleId] = useState("");
  const [fare, setFare] = useState(0);
  const [suggestions, setSuggestions] = useState<{ id: string; label: string }[]>([]);
  const [busy, setBusy] = useState(false);

  async function search() {
    const result = await api<{ suggestions: { id: string; label: string }[] }>(`/api/pickup/places?q=${encodeURIComponent(query)}`);
    setSuggestions(result.suggestions ?? []);
  }

  async function quote() {
    setBusy(true);
    try {
      const place = await api<{ destination: { id: string; label: string } }>(`/api/pickup/place?id=${encodeURIComponent(destinationId)}`);
      setDestinationLabel(place.destination.label);
      const result = await api<{ quote: { fares: { vehicleId: string; farePence: number; available: boolean }[] } }>("/api/pickup/quote", {
        method: "POST",
        body: JSON.stringify({ airportId, destinationId: place.destination.id, arrivalDate: date, arrivalTime: time, passengers: 1, largeBags: 1, cabinBags: 1 }),
      });
      const chosen = result.quote.fares.find((item) => item.available) ?? result.quote.fares[0];
      setVehicleId(chosen?.vehicleId ?? "");
      setFare(chosen?.farePence ?? 0);
      setDestinationId(place.destination.id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The quote could not be prepared.");
    }
    setBusy(false);
  }

  async function pay() {
    setBusy(true);
    try {
      const checkout = await api<{ url?: string; holdId?: string }>("/api/pickup/payments/checkout", {
        method: "POST",
        body: JSON.stringify({
          draft: {
            airportId, destinationId, arrivalDate: date, arrivalTime: time, passengers: 1, largeBags: 1, cabinBags: 1, vehicleId, addonIds: [],
            passenger: { firstName: me.user.firstName || "Guest", lastName: me.user.lastName || "Traveller", email: me.user.email, phone: me.user.phone || "07000000000" },
            departureCountry: country, childSeat: false, assistance: false,
          },
        }),
      });
      if (checkout.url) await WebBrowser.openBrowserAsync(checkout.url);
      if (checkout.holdId) await api("/api/pickup/payments/complete", { method: "POST", body: JSON.stringify({ bookingId: checkout.holdId }) }).catch(() => undefined);
      setMessage("Payment opened. The booking appears here and on the website once it is confirmed.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Payment could not be started.");
    }
    setBusy(false);
  }

  return (
    <Screen>
      <Title>Airport pickup</Title>
      <Tabs items={airports.map(([id, label]) => ({ id, label }))} value={airportId} onChange={setAirportId} />
      <Field label="Destination" value={query} onChange={setQuery} placeholder="Postcode or address" />
      <Button label="Search addresses" tone="ghost" onPress={() => search().catch((error) => setMessage(error.message))} />
      {suggestions.map((item) => <Button key={item.id} label={item.label} tone="ghost" onPress={() => { setDestinationId(item.id); setQuery(item.label); setSuggestions([]); }} />)}
      <Field label="Arrival date" value={date} onChange={setDate} placeholder="YYYY-MM-DD" />
      <Field label="Arrival time" value={time} onChange={setTime} placeholder="HH:MM" />
      <Field label="Flying from" value={country} onChange={setCountry} />
      <Busy show={busy} />
      <Button label="Get quote" onPress={quote} />
      {fare ? <Card><Text style={styles.cardTitle}>{destinationLabel}</Text><Muted>{money(fare)}</Muted><Button label="Pay securely" onPress={pay} /></Card> : null}
    </Screen>
  );
}

function TripsScreen({ setScreen, setMessage, email }: { setScreen: (screen: string) => void; setMessage: (message: string) => void; email: string }) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [live, setLive] = useState<{ lastLatitude?: string | null; lastLongitude?: string | null; status?: string; driverName?: string } | null>(null);
  const [active, setActive] = useState("");
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");

  async function load() {
    const [pickup, mine] = await Promise.all([
      api<{ bookings: Booking[] }>(`/api/pickup/bookings?email=${encodeURIComponent(email)}`),
      api<{ requests: RequestRow[] }>("/api/requests"),
    ]);
    setBookings(pickup.bookings ?? []);
    setRequests(mine.requests ?? []);
  }

  useEffect(() => { load().catch((error) => setMessage(error.message)); }, []);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => {
      api<typeof live>(`/api/pickup/bookings/${active}/live`).then(setLive).catch(() => undefined);
    }, 8000);
    return () => clearInterval(timer);
  }, [active]);

  const point = live?.lastLatitude && live.lastLongitude ? { latitude: Number(live.lastLatitude), longitude: Number(live.lastLongitude) } : null;

  return (
    <Screen>
      <Title>Your trips</Title>
      <Button label="Refresh" tone="ghost" onPress={() => load().catch((error) => setMessage(error.message))} />
      {bookings.map((booking) => (
        <Card key={booking.id}>
          <Text style={styles.cardTitle}>{booking.reference || "Airport pickup"}</Text>
          <Muted>{booking.status} · {booking.flight?.airportLabel} · {booking.destination?.label}</Muted>
          <Muted>{money(booking.totalPence)}</Muted>
          {booking.driver ? <Muted>{booking.driver.name} · {booking.driver.phone} · {booking.driver.registration}</Muted> : null}
          <Button label="Track trip" onPress={() => { setActive(booking.id); setScreen("trip"); }} />
          {booking.status === "completed" ? <Button label="Share receipt" tone="ghost" onPress={() => Share.share({ message: `SettlingIN receipt ${booking.reference || booking.id} ${money(booking.totalPence)}` })} /> : null}
        </Card>
      ))}
      {active ? <Card>
        <Text style={styles.cardTitle}>Live trip</Text>
        <Muted>{live?.status || "Waiting for the driver"} {live?.driverName || ""}</Muted>
        {point ? <MapView style={styles.map} initialRegion={{ ...point, latitudeDelta: 0.05, longitudeDelta: 0.05 }}><Marker coordinate={point} title="Driver" /></MapView> : <Muted>The map appears when the driver shares a location.</Muted>}
        <Field label="Rating" value={rating} onChange={setRating} keyboard="numeric" />
        <Field label="Review" value={comment} onChange={setComment} />
        <Button label="Send review" onPress={() => api("/api/pickup/review", { method: "POST", body: JSON.stringify({ bookingId: active, rating: Number(rating), comment }) }).then(() => setMessage("Review saved.")).catch((error) => setMessage(error.message))} />
      </Card> : null}
      <Title>Requests</Title>
      {requests.map((item) => <Card key={item.id}><Text style={styles.cardTitle}>{item.title}</Text><Muted>{item.status} · {item.summary}</Muted></Card>)}
    </Screen>
  );
}

function ServiceScreen({ setMessage }: { setMessage: (message: string) => void }) {
  const [slug, setSlug] = useState(services[0].slug);
  const service = services.find((item) => item.slug === slug) ?? services[0];
  const [fields, setFields] = useState<Record<string, string>>({});
  return (
    <Screen>
      <Title>Book a service</Title>
      <Tabs items={services.map((item) => ({ id: item.slug, label: item.title }))} value={slug} onChange={setSlug} />
      {service.fields.map(([key, label]) => <Field key={key} label={label} value={fields[key] ?? ""} onChange={(value) => setFields({ ...fields, [key]: value })} />)}
      <Button label="Send request" onPress={() => api("/api/local-services/requests", { method: "POST", body: JSON.stringify({ service: slug, fields }) }).then(() => setMessage("Request sent. It is on the website and in your account.")).catch((error) => setMessage(error.message))} />
    </Screen>
  );
}

function AlertsScreen() {
  const [items, setItems] = useState<Notice[]>([]);
  useEffect(() => { api<{ notifications: Notice[] }>("/api/notifications").then((result) => setItems(result.notifications ?? [])).catch(() => undefined); }, []);
  return (
    <Screen>
      <Title>Notifications</Title>
      <Button label="Mark all read" tone="ghost" onPress={() => api("/api/notifications", { method: "POST", body: JSON.stringify({ action: "read-all" }) }).then(() => setItems((current) => current.map((item) => ({ ...item, read: true }))))} />
      {items.map((item) => <Card key={item.id}><Text style={styles.cardTitle}>{item.title}</Text><Muted>{item.body}</Muted></Card>)}
    </Screen>
  );
}

function HelpScreen() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  return (
    <Screen>
      <Title>Help Centre</Title>
      <Field label="Question" value={question} onChange={setQuestion} />
      <Button label="Ask" onPress={() => api<{ content: string }>("/api/help/ask", { method: "POST", body: JSON.stringify({ question }) }).then((result) => setAnswer(result.content))} />
      {answer ? <Card><Muted>{answer}</Muted></Card> : null}
    </Screen>
  );
}

function SupportScreen({ setMessage }: { setMessage: (message: string) => void }) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  return (
    <Screen>
      <Title>Support ticket</Title>
      <Field label="Subject" value={subject} onChange={setSubject} />
      <Field label="Message" value={body} onChange={setBody} />
      <Button label="Send ticket" onPress={() => api("/api/support/tickets", { method: "POST", body: JSON.stringify({ subject, message: body }) }).then(() => setMessage("Ticket sent.")).catch((error) => setMessage(error.message))} />
    </Screen>
  );
}

function PaymentsScreen() {
  const [payments, setPayments] = useState<{ id: string; service?: string; amountPence?: number; status?: string; receiptNumber?: string }[]>([]);
  useEffect(() => { api<{ payments: typeof payments }>("/api/payments").then((result) => setPayments(result.payments ?? [])).catch(() => undefined); }, []);
  return (
    <Screen>
      <Title>Payments</Title>
      {payments.map((payment) => (
        <Card key={payment.id}>
          <Text style={styles.cardTitle}>{payment.service || "Payment"}</Text>
          <Muted>{payment.status} · {money(payment.amountPence ?? 0)}</Muted>
          <Button label="Share receipt" tone="ghost" onPress={() => Share.share({ message: `SettlingIN receipt ${payment.receiptNumber || payment.id}` })} />
        </Card>
      ))}
    </Screen>
  );
}

function ReferralScreen({ me }: { me: Me }) {
  const link = `${SITE_URL}/create-account?ref=${encodeURIComponent(me.user.id)}`;
  return (
    <Screen>
      <Title>Referral programme</Title>
      <Muted>Share your SettlingIN invite. The new account uses the same platform as the website and this app.</Muted>
      <Card><Muted>{link}</Muted></Card>
      <Button label="Share invite" onPress={() => Share.share({ message: `Join me on SettlingIN: ${link}` })} />
    </Screen>
  );
}

function ProfileScreen({ me, setScreen, setMessage }: { me: Me; setScreen: (screen: string) => void; setMessage: (message: string) => void }) {
  return (
    <Screen>
      <Title>Profile</Title>
      <Card>
        <Text style={styles.cardTitle}>{me.user.firstName} {me.user.lastName}</Text>
        <Muted>{me.user.email}</Muted>
        <Muted>{me.user.phone}</Muted>
        <Muted>{me.user.city} {me.user.postcode}</Muted>
      </Card>
      <Button label="Upload profile photo" tone="ghost" onPress={async () => {
        const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7 });
        if (picked.canceled || !picked.assets[0]) return;
        setMessage("Photo selected. Open the website profile page to finish a document review if the upload needs admin checks.");
      }} />
      <Button label="Turn on Face ID or fingerprint" tone="ghost" onPress={async () => {
        const result = await LocalAuthentication.authenticateAsync({ promptMessage: "Enable device unlock" });
        if (result.success) {
          await SecureStore.setItemAsync("settlingin.biometric", "on");
          setMessage("Device unlock is on for this phone.");
        }
      }} />
      <Button label="Help Centre" tone="ghost" onPress={() => setScreen("help")} />
      <Button label="Support" tone="ghost" onPress={() => setScreen("support")} />
      <Button label="Sign out" tone="danger" onPress={async () => { await supabase.auth.signOut(); setMessage(""); }} />
    </Screen>
  );
}

function PartnerBody({ screen, setScreen, setMessage, me }: { screen: string; setScreen: (screen: string) => void; setMessage: (message: string) => void; busy: boolean; setBusy: (busy: boolean) => void; me: Me }) {
  if (screen === "earnings") return <EarningsScreen />;
  if (screen === "alerts") return <AlertsScreen />;
  if (screen === "me") return <ProfileScreen me={me} setScreen={setScreen} setMessage={setMessage} />;
  return <JobsScreen setMessage={setMessage} me={me} />;
}

function JobsScreen({ setMessage, me }: { setMessage: (message: string) => void; me: Me }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [tab, setTab] = useState("new");
  const [open, setOpen] = useState<Job | null>(null);
  const [verification, setVerification] = useState(me.user.verificationStatus || "Unknown");

  async function load() {
    const result = await api<{ jobs: Job[] }>("/api/partner/jobs");
    setJobs(result.jobs ?? []);
    const status = await api<{ status?: string }>("/api/partner/verification-status").catch(() => ({ status: me.user.verificationStatus }));
    if (status.status) setVerification(status.status);
  }

  useEffect(() => {
    load().catch((error) => setMessage(error.message));
    const timer = setInterval(() => load().catch(() => undefined), 10000);
    return () => clearInterval(timer);
  }, []);

  const visible = useMemo(() => jobs.filter((job) => {
    if (tab === "new") return !job.mine && !["completed", "cancelled", "picked_up"].includes(job.status);
    if (tab === "assigned") return job.mine && !["completed", "cancelled"].includes(job.status);
    return ["completed", "cancelled", "picked_up"].includes(job.status);
  }), [jobs, tab]);

  async function act(id: string, action: string, extra: Record<string, unknown> = {}) {
    await api("/api/partner/jobs", { method: "POST", body: JSON.stringify({ id, action, ...extra }) });
    await load();
  }

  return (
    <Screen>
      <Title>Driver jobs</Title>
      <Muted>Verification: {verification}{me.user.partnerVerified ? " · Verified partner" : ""}</Muted>
      <Tabs items={[{ id: "new", label: "New" }, { id: "assigned", label: "Assigned" }, { id: "past", label: "Past" }]} value={tab} onChange={setTab} />
      <Button label="Refresh" tone="ghost" onPress={() => load().catch((error) => setMessage(error.message))} />
      {visible.map((job) => (
        <Card key={job.id}>
          <Text style={styles.cardTitle}>{job.title}</Text>
          <Muted>{job.status} · {job.summary}</Muted>
          <Button label="Trip details" tone="ghost" onPress={() => setOpen(job)} />
        </Card>
      ))}
      {open ? <Card>
        <Text style={styles.cardTitle}>{open.passenger || open.title}</Text>
        <Muted>{open.airport} to {open.city}</Muted>
        <Muted>{open.phone}</Muted>
        {open.pickup?.lat && open.pickup.lng ? <MapView style={styles.map} initialRegion={{ latitude: Number(open.pickup.lat), longitude: Number(open.pickup.lng), latitudeDelta: 0.08, longitudeDelta: 0.08 }}><Marker coordinate={{ latitude: Number(open.pickup.lat), longitude: Number(open.pickup.lng) }} title="Pickup" /></MapView> : null}
        {!open.mine ? <Button label="Accept booking" onPress={() => act(open.id, "accept").catch((error) => setMessage(error.message))} /> : null}
        {!open.mine ? <Button label="Decline booking" tone="ghost" onPress={() => act(open.id, "decline").catch((error) => setMessage(error.message))} /> : null}
        {open.mine ? <Button label="Start trip" onPress={async () => {
          try {
            const fix = await currentFix();
            await act(open.id, "start", fix);
            await startTripTracking(open.id);
            setMessage("Trip started. Location sharing is on.");
          } catch (error) { setMessage(error instanceof Error ? error.message : "The trip could not start."); }
        }} /> : null}
        {open.mine ? <Button label="Arrived at pickup" tone="ghost" onPress={() => act(open.id, "arrive").catch((error) => setMessage(error.message))} /> : null}
        {open.mine ? <Button label="Passenger picked up" tone="ghost" onPress={() => act(open.id, "pickup").catch((error) => setMessage(error.message))} /> : null}
        {open.mine ? <Button label="Complete trip" onPress={async () => {
          const fix = await currentFix().catch(() => ({}));
          await act(open.id, "deliver", fix).then(() => stopTripTracking()).catch((error) => setMessage(error.message));
        }} /> : null}
        {open.dropoff?.lat ? <Button label="Open navigation" tone="ghost" onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${open.dropoff?.lat},${open.dropoff?.lng}`)} /> : null}
      </Card> : null}
    </Screen>
  );
}

function EarningsScreen() {
  const [balance, setBalance] = useState<Record<string, unknown> | null>(null);
  const [reviews, setReviews] = useState<{ rating?: number; comment?: string }[]>([]);
  useEffect(() => {
    api<{ balance: Record<string, unknown> }>("/api/partner/earnings").then((result) => setBalance(result.balance)).catch(() => undefined);
    api<{ reviews: { rating?: number; comment?: string }[] }>("/api/partner/reviews").then((result) => setReviews(result.reviews ?? [])).catch(() => undefined);
  }, []);
  return (
    <Screen>
      <Title>Earnings</Title>
      <Card><Muted>{balance ? JSON.stringify(balance) : "Loading earnings"}</Muted></Card>
      <Title>Reviews</Title>
      {reviews.map((review, index) => <Card key={index}><Muted>{review.rating} · {review.comment}</Muted></Card>)}
    </Screen>
  );
}

function AdminBody({ screen, setMessage }: { screen: string; setMessage: (message: string) => void }) {
  const [stats, setStats] = useState<{ users?: { total: number }; pickups?: { waiting: number; progress: number }; finance?: { profit: number; revenue: number } } | null>(null);
  const [bookings, setBookings] = useState<{ id: string; reference?: string; status: string; passenger?: { firstName?: string; lastName?: string } }[]>([]);
  const [drivers, setDrivers] = useState<{ partnerId: string; name: string }[]>([]);
  const [people, setPeople] = useState<{ id: string; name: string; email: string; status: string }[]>([]);
  const [tickets, setTickets] = useState<{ id: string; title?: string; summary?: string; status?: string }[]>([]);
  const [reply, setReply] = useState("");

  useEffect(() => {
    api<typeof stats>("/api/admin/analytics?range=today").then(setStats).catch((error) => setMessage(error.message));
    api<{ bookings: typeof bookings; drivers: typeof drivers }>("/api/pickup/admin/bookings").then((result) => { setBookings(result.bookings ?? []); setDrivers(result.drivers ?? []); }).catch(() => undefined);
    api<{ accounts: typeof people }>(`/api/mobile/admin/directory?kind=${screen === "admin-people" ? "partner" : "user"}`).then((result) => setPeople(result.accounts ?? [])).catch(() => undefined);
    api<{ requests: typeof tickets }>("/api/admin/requests?kind=support").then((result) => setTickets(result.requests ?? [])).catch(() => undefined);
  }, [screen]);

  if (screen === "admin-bookings") {
    return (
      <Screen>
        <Title>Bookings</Title>
        {bookings.slice(0, 30).map((booking) => (
          <Card key={booking.id}>
            <Text style={styles.cardTitle}>{booking.reference || booking.id}</Text>
            <Muted>{booking.status} · {booking.passenger?.firstName} {booking.passenger?.lastName}</Muted>
            {drivers.slice(0, 4).map((driver) => <Button key={driver.partnerId} label={`Assign ${driver.name}`} tone="ghost" onPress={() => api("/api/pickup/admin/bookings", { method: "POST", body: JSON.stringify({ id: booking.id, partnerId: driver.partnerId, reason: "Assigned from the mobile admin app" }) }).then(() => setMessage("Driver assigned.")).catch((error) => setMessage(error.message))} />)}
          </Card>
        ))}
      </Screen>
    );
  }
  if (screen === "admin-people") {
    return (
      <Screen>
        <Title>Users and partners</Title>
        <Button label="Show partners" tone="ghost" onPress={() => api<{ accounts: typeof people }>("/api/mobile/admin/directory?kind=partner").then((result) => setPeople(result.accounts ?? []))} />
        {people.map((person) => <Card key={person.id}><Text style={styles.cardTitle}>{person.name}</Text><Muted>{person.email} · {person.status}</Muted></Card>)}
      </Screen>
    );
  }
  if (screen === "admin-support") {
    return (
      <Screen>
        <Title>Urgent support</Title>
        <Field label="Reply" value={reply} onChange={setReply} />
        {tickets.slice(0, 20).map((ticket) => (
          <Card key={ticket.id}>
            <Text style={styles.cardTitle}>{ticket.title || "Ticket"}</Text>
            <Muted>{ticket.summary}</Muted>
            <Button label="Send reply" onPress={() => api("/api/admin/requests", { method: "POST", body: JSON.stringify({ id: ticket.id, reply }) }).then(() => setMessage("Reply sent.")).catch((error) => setMessage(error.message))} />
          </Card>
        ))}
      </Screen>
    );
  }
  return (
    <Screen>
      <Title>Admin</Title>
      <Muted>Complex administration stays on the website.</Muted>
      <Card><Text style={styles.cardTitle}>Users</Text><Muted>{stats?.users?.total ?? "—"}</Muted></Card>
      <Card><Text style={styles.cardTitle}>Pickups waiting</Text><Muted>{stats?.pickups?.waiting ?? "—"}</Muted></Card>
      <Card><Text style={styles.cardTitle}>Financial summary</Text><Muted>Revenue {money(stats?.finance?.revenue ?? 0)} · Profit {money(stats?.finance?.profit ?? 0)}</Muted></Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1, backgroundColor: colors.background },
  boot: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, backgroundColor: colors.background },
  header: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 10 },
  logo: { width: 36, height: 36, borderRadius: 10 },
  brand: { fontWeight: "700", color: colors.foreground },
  hello: { color: colors.muted },
  link: { color: colors.primary, fontWeight: "700" },
  message: { marginHorizontal: 16, color: colors.foreground },
  hero: { width: 72, height: 72, borderRadius: 18 },
  cardTitle: { fontSize: 17, fontWeight: "700", color: colors.foreground },
  map: { height: 180, borderRadius: 16 },
});
