import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import * as Linking from "expo-linking";
import * as LocalAuthentication from "expo-local-authentication";
import * as Location from "expo-location";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useMemo, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { api, money } from "./api";
import { airports, guides, localFields, services } from "./catalog";
import { SITE_URL } from "./config";
import { supabase } from "./session";
import { colors } from "./theme";
import { Busy, Button, Card, Chip, EmptyState, Field, Heading, Icon, ListRow, Muted, Pill, Progress, Screen, Section, Skeleton, Title, type IconName } from "./ui";

export type Me = {
  user: { id: string; email: string; emailVerified: boolean; firstName: string; lastName: string; phone: string; avatarUrl: string; verificationStatus: string; partnerVerified: boolean; city: string; postcode: string };
  admin: boolean;
};

type RequestRow = { id: string; title: string; summary: string; status: string; kind: string; createdAt: string; adminReply?: string; messages?: { id: string; role: string; name: string; body: string }[] };
type Notice = { id: string; title: string; body: string; preview?: string; read: boolean; href: string; createdAt: string; category?: string };
type Payment = { id: string; service?: string; status: string; amountPence?: number; reference?: string; paymentReference?: string; receiptNumber?: string; refundStatus?: string; createdAt?: string };
type Route = { name: string; id?: string };
type TabId = "home" | "bookings" | "services" | "alerts" | "profile";

const BIOMETRIC = "settlingin.biometric";
const serviceIcons: Record<string, IconName> = {
  pickup: "airplane-outline",
  accommodation: "home-outline",
  job: "briefcase-outline",
  cv: "document-text-outline",
  driving: "car-outline",
  assistant: "chatbubble-ellipses-outline",
  removals: "cube-outline",
  translation: "language-outline",
  assistance: "people-outline",
  cleaning: "sparkles-outline",
  it: "laptop-outline",
  "career-transition": "trending-up-outline",
  skills: "school-outline",
  sponsorship: "ribbon-outline",
};

const accommodationTypes = ["Studio Apartment", "1 Bedroom Apartment", "2 Bedroom Apartment", "3 Bedroom Apartment", "Shared Apartment", "Student Accommodation", "Ensuite Room", "Single Room", "Double Room", "Family House", "Short Stay Apartment", "Airbnb / Temporary Accommodation", "Other"];
const budgets = ["Under £500", "£500 – £700", "£700 – £900", "£900 – £1,200", "£1,200 – £1,500", "£1,500+"];
const stayLengths = ["Less than 1 Month", "1–3 Months", "3–6 Months", "6–12 Months", "More than 12 Months"];
const documentLanguages = ["English", "French", "Spanish", "Arabic", "Portuguese", "Chinese", "Hindi", "Urdu", "Yoruba", "Igbo", "Hausa", "Swahili", "Italian", "German", "Turkish", "Bengali", "Polish", "Romanian", "Russian", "Other"];
const partnerOffers = [["airport_driver", "Drivers"], ["recruitment", "Recruitment agencies"], ["accommodation", "Estate agents"], ["personal_assistant", "Personal assistants"], ["driving_instructor", "Driving instructors"], ["other", "Moving companies"]] as const;

async function fileBytes(uri: string) {
  const response = await fetch(uri);
  return response.arrayBuffer();
}

const checklist = [
  ["profile", "Account Created"], ["email", "Email Verified"], ["home", "Find Accommodation"], ["bank", "Open UK Bank Account"],
  ["ni", "National Insurance Number"], ["share", "Share Code"], ["gp", "GP Registration"], ["job", "Job Search"],
  ["tax", "Tax Understanding"], ["transport", "Public Transport"], ["drive", "Driving Licence"], ["career", "Career Growth"],
] as const;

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

function dayGroup(value: string) {
  const date = new Date(value);
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const stamp = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  if (stamp === start) return "Today";
  if (stamp === start - 86400000) return "Yesterday";
  return "Earlier";
}

function statusTone(status: string): "blue" | "green" | "amber" | "red" {
  const value = status.toLowerCase();
  if (value.includes("complete") || value.includes("paid") || value.includes("confirm")) return "green";
  if (value.includes("cancel") || value.includes("fail")) return "red";
  if (value.includes("pending") || value.includes("wait") || value.includes("review")) return "amber";
  return "blue";
}

function openService(open: (name: string, id?: string) => void, id: string) {
  open(id === "assistant" ? "assistant" : "service", id);
}

export function Portal({ me, onSignedOut, onRefreshMe }: { me: Me; onSignedOut: () => void; onRefreshMe: () => Promise<void> }) {
  const [tab, setTab] = useState<TabId>("home");
  const [stacks, setStacks] = useState<Record<TabId, Route[]>>({ home: [], bookings: [], services: [], alerts: [], profile: [] });
  const stack = stacks[tab];
  const route = stack[stack.length - 1];

  function open(name: string, id?: string) {
    setStacks((current) => ({ ...current, [tab]: [...current[tab], { name, id }] }));
  }
  function back() {
    setStacks((current) => ({ ...current, [tab]: current[tab].slice(0, -1) }));
  }
  function goTab(next: TabId) {
    setTab(next);
  }

  const tabs: { id: TabId; label: string; icon: IconName }[] = [
    { id: "home", label: "Home", icon: "home-outline" },
    { id: "bookings", label: "Bookings", icon: "calendar-outline" },
    { id: "services", label: "Services", icon: "grid-outline" },
    { id: "alerts", label: "Notifications", icon: "notifications-outline" },
    { id: "profile", label: "Profile", icon: "person-outline" },
  ];

  return (
    <View style={styles.shell}>
      <View style={styles.appbar}>
        {route ? <Pressable onPress={back} style={styles.iconBtn}><Icon name="chevron-back" color={colors.primary} /></Pressable> : <Text style={styles.brand}>SettlingIN</Text>}
        <View style={styles.appActions}>
          <Pressable onPress={() => open("search")} style={styles.iconBtn}><Icon name="search-outline" color={colors.foreground} /></Pressable>
          <Pressable onPress={() => open("alerts-home")} style={styles.iconBtn}><Icon name="notifications-outline" color={colors.foreground} /></Pressable>
        </View>
      </View>
      <View style={{ flex: 1 }}>
        <View style={[styles.pane, route || tab !== "home" ? styles.hidden : null]}><Home me={me} open={open} /></View>
        <View style={[styles.pane, route || tab !== "bookings" ? styles.hidden : null]}><Bookings open={open} /></View>
        <View style={[styles.pane, route || tab !== "services" ? styles.hidden : null]}><Services open={open} /></View>
        <View style={[styles.pane, route || tab !== "alerts" ? styles.hidden : null]}><Alerts open={open} /></View>
        <View style={[styles.pane, route || tab !== "profile" ? styles.hidden : null]}><Profile me={me} open={open} onSignedOut={onSignedOut} /></View>
        {route ? <View style={styles.pane}><StackScreen route={route} me={me} open={open} back={back} onSignedOut={onSignedOut} onRefreshMe={onRefreshMe} /></View> : null}
      </View>
      <View style={styles.tabs}>
        {tabs.map((item) => {
          const on = tab === item.id && !route;
          return (
            <Pressable key={item.id} onPress={() => goTab(item.id)} style={styles.tab}>
              <Icon name={item.icon} size={22} color={on ? colors.primary : colors.muted} />
              <Text style={[styles.tabText, on && styles.tabOn]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function StackScreen({ route, me, open, back, onSignedOut, onRefreshMe }: { route: Route; me: Me; open: (name: string, id?: string) => void; back: () => void; onSignedOut: () => void; onRefreshMe: () => Promise<void> }) {
  if (route.name === "service") return <ServiceFlow id={route.id || ""} me={me} open={open} back={back} />;
  if (route.name === "request") return <RequestDetail id={route.id || ""} open={open} />;
  if (route.name === "document") return <DocumentDetail id={route.id || ""} />;
  if (route.name === "trip") return <TripDetail id={route.id || ""} me={me} open={open} />;
  if (route.name === "guide") return <GuideReader slug={route.id || ""} />;
  if (route.name === "payments") return <Payments />;
  if (route.name === "help") return <Help open={open} />;
  if (route.name === "settings") return <Settings me={me} open={open} onSignedOut={onSignedOut} onRefreshMe={onRefreshMe} />;
  if (route.name === "edit") return <EditProfile me={me} onSaved={onRefreshMe} />;
  if (route.name === "search") return <Search open={open} />;
  if (route.name === "knowledge") return <Knowledge open={open} />;
  if (route.name === "assistant") return <Assistant me={me} />;
  if (route.name === "reviews") return <Reviews />;
  if (route.name === "checklist") return <Checklist me={me} />;
  if (route.name === "alerts-home") return <Alerts open={open} />;
  return <Screen><Muted>That screen is not available.</Muted></Screen>;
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
  const active = requests.find((item) => !["closed", "completed", "cancelled", "Trip Completed", "Cancelled"].includes(item.status));
  const upcoming = requests.filter((item) => item.id !== active?.id && !["closed", "completed", "cancelled", "Trip Completed", "Cancelled"].includes(item.status)).slice(0, 3);
  const unread = notices.filter((item) => !item.read).length;

  return (
    <Screen refreshing={loading} onRefresh={() => void load()}>
      <View style={styles.heroTop}>
        <View style={styles.avatar}>{me.user.avatarUrl ? <Image source={{ uri: me.user.avatarUrl }} style={styles.avatarImage} /> : <Text style={styles.avatarText}>{(me.user.firstName || "S").slice(0, 1)}</Text>}</View>
        <View style={{ flex: 1 }}>
          <Muted>{greeting()}</Muted>
          <Heading>{name}</Heading>
        </View>
        <Pill label={me.user.emailVerified ? "Verified" : "Verify email"} tone={me.user.emailVerified ? "green" : "amber"} />
      </View>
      <Pressable onPress={() => open("search")} style={styles.search}><Icon name="search-outline" color={colors.muted} /><Text style={styles.searchText}>Search services and guides</Text></Pressable>
      {unread ? <Pressable onPress={() => open("alerts-home")}><Text style={styles.link}>{unread} unread notification{unread === 1 ? "" : "s"}</Text></Pressable> : null}
      <View style={styles.banner}>
        <Text style={styles.bannerKicker}>YOUR JOURNEY</Text>
        <Text style={styles.bannerTitle}>Let’s continue settling in the UK.</Text>
        <Pressable onPress={() => open("checklist")}><Text style={styles.bannerLink}>Open settlement checklist</Text></Pressable>
      </View>
      {loading ? <Skeleton /> : null}
      {active ? (
        <Card onPress={() => open(active.kind === "pickup" ? "trip" : "request", active.id)}>
          <Muted>Active booking</Muted>
          <View style={styles.rowBetween}><Text style={styles.cardTitle}>{active.title}</Text><Pill label={active.status.replaceAll("_", " ")} tone={statusTone(active.status)} /></View>
          <Muted>{active.summary}</Muted>
          <Muted>{when(active.createdAt)} · {active.id}</Muted>
          <Text style={styles.link}>{active.kind === "pickup" ? "Track trip" : "View details"}</Text>
        </Card>
      ) : null}
      <Section title="Quick services" action="Search" onPress={() => open("search")} />
      <View style={styles.grid}>
        {services.map((service) => (
          <Pressable key={service.id} onPress={() => openService(open, service.id)} style={[styles.tile, { backgroundColor: service.tint }]}>
            <Icon name={serviceIcons[service.id] || "ellipse-outline"} color={colors.primary} />
            <Text style={styles.tileTitle}>{service.title}</Text>
          </Pressable>
        ))}
      </View>
      <Section title="Upcoming bookings" />
      {upcoming.map((item) => <BookingCard key={item.id} item={item} onPress={() => open(item.kind === "pickup" ? "trip" : "request", item.id)} onRepeat={() => openService(open, item.kind === "pickup" ? "pickup" : item.kind)} />)}
      {!loading && !active && upcoming.length === 0 ? <EmptyState icon="calendar-outline" title="No bookings yet" body="Book your first Airport Pickup to get started." action="Book Airport Pickup" onPress={() => open("service", "pickup")} /> : null}
      <Section title="Recent activity" />
      {requests.slice(0, 3).map((item) => <BookingCard key={`recent-${item.id}`} item={item} onPress={() => open(item.kind === "pickup" ? "trip" : "request", item.id)} />)}
      <Section title="Recommended services" />
      {services.slice(0, 4).map((service) => <ListRow key={service.id} icon={serviceIcons[service.id] || "ellipse-outline"} title={service.title} subtitle={service.body} onPress={() => openService(open, service.id)} />)}
      <Section title="Latest updates" />
      {notices.slice(0, 3).map((notice) => <Card key={notice.id}><Text style={styles.cardTitle}>{notice.title}</Text><Muted>{notice.preview || notice.body}</Muted></Card>)}
      <ListRow icon="book-outline" title="Knowledge Centre" subtitle="Guides for everyday life in the UK" onPress={() => open("knowledge")} />
      <ListRow icon="help-circle-outline" title="Help Centre" subtitle="FAQs, tickets, and support" onPress={() => open("help")} />
      <ListRow icon="chatbubble-ellipses-outline" title="SettlingAI" subtitle="Ask about settling in the UK" onPress={() => open("assistant")} />
    </Screen>
  );
}

function BookingCard({ item, onPress, onRepeat }: { item: RequestRow; onPress: () => void; onRepeat?: () => void }) {
  return (
    <Card onPress={onPress}>
      <View style={styles.rowBetween}>
        <Text style={styles.cardTitle}>{item.title || item.kind}</Text>
        <Pill label={item.status.replaceAll("_", " ")} tone={statusTone(item.status)} />
      </View>
      <Muted>{item.summary}</Muted>
      <Muted>{when(item.createdAt)} · {item.id}</Muted>
      <View style={styles.rowBetween}>
        <Text style={styles.link}>View details</Text>
        {onRepeat ? <Pressable onPress={onRepeat}><Text style={styles.link}>Repeat booking</Text></Pressable> : null}
      </View>
    </Card>
  );
}

function Bookings({ open }: { open: (name: string, id?: string) => void }) {
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  async function load() {
    setLoading(true);
    const [body, documents, cvs, cleaning, assistance] = await Promise.all([
      api<{ requests: RequestRow[] }>("/api/requests").catch(() => ({ requests: [] })),
      api<{ requests?: { id: string; documentTitle?: string; status?: string; createdAt?: string }[] }>("/api/documents/requests").catch(() => ({ requests: [] })),
      api<{ requests?: { id: string; jobTitle?: string; status?: string; createdAt?: string }[] }>("/api/cv/requests").catch(() => ({ requests: [] })),
      api<{ bookings?: { id: string; status?: string; city?: string; createdAt?: string }[] }>("/api/cleaning/bookings").catch(() => ({ bookings: [] })),
      api<{ bookings?: { id: string; status?: string; city?: string; createdAt?: string }[] }>("/api/assistance/bookings").catch(() => ({ bookings: [] })),
    ]);
    const extra: RequestRow[] = [
      ...(documents.requests ?? []).map((item) => ({ id: item.id, title: item.documentTitle || "Document translation", summary: "Document request", status: item.status || "submitted", kind: "document", createdAt: item.createdAt || "" })),
      ...(cvs.requests ?? []).map((item) => ({ id: item.id, title: item.jobTitle || "UK CV Assistant", summary: "CV request", status: item.status || "submitted", kind: "cv", createdAt: item.createdAt || "" })),
      ...(cleaning.bookings ?? []).map((item) => ({ id: item.id, title: "Cleaning", summary: item.city || "Cleaning booking", status: item.status || "submitted", kind: "cleaning", createdAt: item.createdAt || "" })),
      ...(assistance.bookings ?? []).map((item) => ({ id: item.id, title: "Personal Assistant", summary: item.city || "Assistant booking", status: item.status || "submitted", kind: "assistance", createdAt: item.createdAt || "" })),
    ];
    const seen = new Set((body.requests ?? []).map((item) => item.id));
    setRequests([...(body.requests ?? []), ...extra.filter((item) => !seen.has(item.id))]);
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);
  return (
    <Screen refreshing={loading} onRefresh={() => void load()}>
      <Title>Bookings</Title>
      <Muted>Every request stays in step with the website.</Muted>
      {loading ? <Skeleton /> : null}
      {requests.map((item) => <BookingCard key={item.id} item={item} onPress={() => open(item.kind === "pickup" ? "trip" : item.kind === "document" ? "document" : "request", item.id)} onRepeat={() => openService(open, item.kind === "pickup" ? "pickup" : item.kind === "document" ? "translation" : item.kind)} />)}
      {!loading && requests.length === 0 ? <EmptyState icon="calendar-outline" title="No bookings yet" body="Book your first Airport Pickup to get started." action="Book Airport Pickup" onPress={() => open("service", "pickup")} /> : null}
    </Screen>
  );
}

function Services({ open }: { open: (name: string, id?: string) => void }) {
  return (
    <Screen>
      <Title>Services</Title>
      <Muted>The same SettlingIN services, arranged for your phone.</Muted>
      <View style={styles.grid}>
        {services.map((service) => (
          <Pressable key={service.id} onPress={() => openService(open, service.id)} style={[styles.tile, { backgroundColor: service.tint }]}>
            <Icon name={serviceIcons[service.id] || "ellipse-outline"} color={colors.primary} />
            <Text style={styles.tileTitle}>{service.title}</Text>
            <Text style={styles.tileBody}>{service.body}</Text>
          </Pressable>
        ))}
      </View>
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
      const key = dayGroup(item.createdAt);
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return ["Today", "Yesterday", "Earlier"].map((label) => [label, map.get(label) ?? []] as const).filter(([, rows]) => rows.length);
  }, [items]);
  return (
    <Screen refreshing={loading} onRefresh={() => void load()}>
      <Title>Notifications</Title>
      <Button label="Mark all as read" tone="ghost" onPress={() => void api("/api/notifications", { method: "POST", body: JSON.stringify({ action: "read-all" }) }).then(load)} />
      <Button label="Delete read notifications" tone="ghost" onPress={() => void api("/api/notifications", { method: "POST", body: JSON.stringify({ action: "delete-read" }) }).then(load)} />
      {loading ? <Skeleton /> : null}
      {groups.map(([label, rows]) => (
        <View key={label} style={{ gap: 10 }}>
          <Heading>{label}</Heading>
          {rows.map((item) => (
            <Pressable key={item.id} onPress={() => {
              if (!item.read) void api("/api/notifications", { method: "POST", body: JSON.stringify({ action: "read", id: item.id }) }).then(load);
              if (item.href.includes("airport-pickup")) open("trip", item.href.split("/").pop());
              else if (item.href.includes("request")) open("request", item.href.split("/").pop());
            }} style={[styles.notice, !item.read && styles.noticeUnread]}>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Muted>{item.body}</Muted>
              <Muted>{when(item.createdAt)}</Muted>
              <Pressable onPress={() => void api("/api/notifications", { method: "POST", body: JSON.stringify({ action: "delete", id: item.id }) }).then(load)}><Text style={styles.link}>Delete</Text></Pressable>
            </Pressable>
          ))}
        </View>
      ))}
      {!loading && items.length === 0 ? <EmptyState icon="notifications-outline" title="You’re up to date" body="Booking and support updates will appear here." /> : null}
    </Screen>
  );
}

function Profile({ me, open, onSignedOut }: { me: Me; open: (name: string, id?: string) => void; onSignedOut: () => void }) {
  const [since, setSince] = useState("");
  const [photoNote, setPhotoNote] = useState("");
  const [partnerNote, setPartnerNote] = useState("");
  useEffect(() => {
    void supabase.from("profiles").select("created_at").eq("id", me.user.id).maybeSingle().then(({ data }) => {
      if (data?.created_at) setSince(when(String(data.created_at)));
    });
  }, [me.user.id]);

  async function changePhoto() {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 });
    const asset = picked.assets?.[0];
    if (!asset) return;
    const path = `${me.user.id}/avatar`;
    const uploaded = await supabase.storage.from("profile-photos").upload(path, await fileBytes(asset.uri), { upsert: true, contentType: asset.mimeType || "image/jpeg" });
    if (uploaded.error) { setPhotoNote(uploaded.error.message); return; }
    const { data } = supabase.storage.from("profile-photos").getPublicUrl(path);
    const avatarUrl = `${data.publicUrl}?v=${Date.now()}`;
    const saved = await supabase.from("profiles").update({ avatar_url: avatarUrl }).eq("id", me.user.id);
    setPhotoNote(saved.error ? saved.error.message : "Profile photo saved.");
  }

  async function joinPartner(category: string) {
    const profile = await supabase.from("profiles").update({ account_type: "partner", partner_role: category, verification_status: "in_progress" }).eq("id", me.user.id);
    if (profile.error) { setPartnerNote(profile.error.message); return; }
    const existing = await supabase.from("partner_applications").select("status").eq("user_id", me.user.id).maybeSingle();
    const application = existing.data
      ? await supabase.from("partner_applications").update({ category, status: existing.data.status === "pending" ? "pending" : "in_progress" }).eq("user_id", me.user.id)
      : await supabase.from("partner_applications").insert({ user_id: me.user.id, category, status: "in_progress", payload: { category } });
    if (application.error) { setPartnerNote(application.error.message); return; }
    await supabase.auth.updateUser({ data: { account_type: "partner", partner_role: category } });
    setPartnerNote("Partner application started. Continue verification on the website.");
  }
  return (
    <Screen>
      <View style={styles.profileHero}>
        <View style={styles.avatarLarge}>{me.user.avatarUrl ? <Image source={{ uri: me.user.avatarUrl }} style={styles.avatarLargeImage} /> : <Text style={styles.avatarText}>{(me.user.firstName || "S").slice(0, 1)}</Text>}</View>
        <Heading>{[me.user.firstName, me.user.lastName].filter(Boolean).join(" ") || "Your profile"}</Heading>
        <Muted>{me.user.email}</Muted>
        <Pill label={me.user.emailVerified ? "Verified" : "Email not verified"} tone={me.user.emailVerified ? "green" : "amber"} />
        {since ? <Muted>Member since {since}</Muted> : null}
        <Button label="Change photo" tone="ghost" onPress={() => void changePhoto().catch((error: Error) => setPhotoNote(error.message))} />
        {photoNote ? <Muted>{photoNote}</Muted> : null}
      </View>
      <Card>
        <Text style={styles.cardTitle}>Personal details</Text>
        <Muted>{me.user.phone || "No phone saved"}</Muted>
        <Muted>{[me.user.city, me.user.postcode].filter(Boolean).join(" · ") || "No address saved"}</Muted>
      </Card>
      <ListRow icon="create-outline" title="Edit profile" subtitle="Name, phone, city, and postcode" onPress={() => open("edit")} />
      <ListRow icon="card-outline" title="Payments" subtitle="History, receipts, and refunds" onPress={() => open("payments")} />
      <ListRow icon="star-outline" title="Reviews" subtitle="Rate a completed airport pickup" onPress={() => open("reviews")} />
      <ListRow icon="checkbox-outline" title="Settlement checklist" subtitle="Track the steps of settling in" onPress={() => open("checklist")} />
      <ListRow icon="settings-outline" title="Settings" subtitle="Account, security, and privacy" onPress={() => open("settings")} />
      <ListRow icon="help-circle-outline" title="Support" subtitle="Help Centre and tickets" onPress={() => open("help")} />
      <Heading>Become a partner</Heading>
      <Muted>Use the same partner application as the website.</Muted>
      <View style={styles.wrap}>{partnerOffers.map(([id, label]) => <Chip key={id} label={label} onPress={() => void joinPartner(id)} />)}</View>
      {partnerNote ? <Muted>{partnerNote}</Muted> : null}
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
  if (id === "cleaning") return <CleaningForm me={me} back={back} />;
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
      <Progress step={step + 1} total={fields.length + 1} />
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
  const [cabin, setCabin] = useState("0");
  const [promo, setPromo] = useState("");
  const [country, setCountry] = useState("United Kingdom");
  const [airline, setAirline] = useState("");
  const [flight, setFlight] = useState("");
  const [phone, setPhone] = useState(me.user.phone);
  const [childSeat, setChildSeat] = useState(false);
  const [assistance, setAssistance] = useState(false);
  const [notes, setNotes] = useState("");
  const [vehicles, setVehicles] = useState<Record<string, string>>({});
  const [fares, setFares] = useState<{ vehicleId: string; farePence: number; available: boolean }[]>([]);
  const [vehicleId, setVehicleId] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void api<{ vehicles?: { id: string; name: string }[] }>("/api/pickup/catalog").then((body) => {
      const map: Record<string, string> = {};
      for (const vehicle of body.vehicles ?? []) map[vehicle.id] = vehicle.name;
      setVehicles(map);
    }).catch(() => undefined);
  }, []);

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
      const body = await api<{ quote: { fares: { vehicleId: string; farePence: number; available: boolean }[] } }>("/api/pickup/quote", { method: "POST", body: JSON.stringify({ airportId, destinationId, arrivalDate: date, arrivalTime: time, passengers: Number(passengers), largeBags: Number(bags), cabinBags: Number(cabin), promoCode: promo }) });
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
        airportId, destinationId, arrivalDate: date, arrivalTime: time, passengers: Number(passengers), largeBags: Number(bags), cabinBags: Number(cabin), promoCode: promo, vehicleId, addonIds: [],
        passenger: { firstName: me.user.firstName || "Guest", lastName: me.user.lastName || me.user.firstName || "Guest", email: me.user.email, phone },
        departureCountry: country, airline, flightNumber: flight, childSeat, assistance, notes,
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
      <Progress step={step + 1} total={5} />
      {step === 0 ? <><Title>Choose airport</Title><View style={styles.wrap}>{airports.map(([id, label]) => <Chip key={id} label={label} selected={airportId === id} onPress={() => setAirportId(id)} />)}</View><Button label="Continue" onPress={() => setStep(1)} /></> : null}
      {step === 1 ? <><Title>Destination</Title><Field label="Address or postcode" value={query} onChange={setQuery} /><Button label="Use typed address" tone="ghost" onPress={() => void api<{ destination?: { id: string; label?: string; address?: string } }>(`/api/pickup/place?address=${encodeURIComponent(query)}&city=${encodeURIComponent(query)}&postcode=${encodeURIComponent(query)}`).then((body) => { if (body.destination) { setDestinationId(body.destination.id); setDestinationLabel(body.destination.address || body.destination.label || query); } })} />{suggestions.map((item) => <Card key={item.id} onPress={() => { setDestinationId(item.id); setDestinationLabel(item.label); setQuery(item.label); }}><Text>{item.label}</Text></Card>)}{destinationLabel ? <Muted>{destinationLabel}</Muted> : null}<Button label="Continue" onPress={() => setStep(2)} disabled={!destinationId} /><Button label="Back" tone="ghost" onPress={() => setStep(0)} /></> : null}
      {step === 2 ? <><Title>Arrival</Title><Field label="Arrival date" value={date} onChange={setDate} placeholder="YYYY-MM-DD" /><Field label="Arrival time" value={time} onChange={setTime} placeholder="HH:MM" /><Field label="Passengers" value={passengers} onChange={setPassengers} keyboard="numeric" /><Field label="Large bags" value={bags} onChange={setBags} keyboard="numeric" /><Field label="Cabin bags" value={cabin} onChange={setCabin} keyboard="numeric" /><Field label="Promo code" value={promo} onChange={setPromo} /><Field label="Flying from" value={country} onChange={setCountry} /><Field label="Airline" value={airline} onChange={setAirline} /><Field label="Flight number" value={flight} onChange={setFlight} /><Field label="Phone" value={phone} onChange={setPhone} keyboard="phone-pad" /><Pressable onPress={() => setChildSeat((value) => !value)}><Text style={styles.link}>{childSeat ? "Child seat requested" : "Add a child seat"}</Text></Pressable><Pressable onPress={() => setAssistance((value) => !value)}><Text style={styles.link}>{assistance ? "Assistance requested" : "Request assistance"}</Text></Pressable><Field label="Notes" value={notes} onChange={setNotes} multiline />{message ? <Muted>{message}</Muted> : null}<Busy show={busy} /><Button label="See vehicles" onPress={() => void quote()} /><Button label="Back" tone="ghost" onPress={() => setStep(1)} /></> : null}
      {step === 3 ? <><Title>Vehicle</Title>{fares.map((fare) => <Card key={fare.vehicleId} onPress={() => fare.available && setVehicleId(fare.vehicleId)}><Text style={styles.cardTitle}>{vehicles[fare.vehicleId] || fare.vehicleId}</Text><Muted>{fare.available ? money(fare.farePence) : "Not available for this trip"}</Muted>{vehicleId === fare.vehicleId ? <Pill label="Selected" /> : null}</Card>)}<Button label="Review" onPress={() => setStep(4)} disabled={!vehicleId} /><Button label="Back" tone="ghost" onPress={() => setStep(2)} /></> : null}
      {step === 4 ? <><Title>Review and pay</Title><Card><Muted>{airports.find((item) => item[0] === airportId)?.[1]}</Muted><Text style={styles.cardTitle}>{destinationLabel}</Text><Muted>{date} · {time}</Muted><Muted>{vehicles[vehicleId] || vehicleId}</Muted><Muted>{money(fares.find((item) => item.vehicleId === vehicleId)?.farePence || 0)}</Muted></Card>{message ? <Muted>{message}</Muted> : null}<Busy show={busy} /><Button label="Pay" onPress={() => void pay()} /><Button label="Back" tone="ghost" onPress={() => setStep(3)} /></> : null}
    </Screen>
  );
}

function AccommodationForm({ me, back }: { me: Me; back: () => void }) {
  const [form, setForm] = useState({ city: me.user.city, area: "", postcodeDistrict: me.user.postcode, accommodationType: "Studio Apartment", budget: "£700 – £900", moveInDate: "", stayLength: "3–6 Months", occupants: "1", furnished: "No Preference", university: "", notes: "" });
  const [bills, setBills] = useState(false);
  const [student, setStudent] = useState(false);
  const [pets, setPets] = useState<"yes" | "no">("no");
  const [parking, setParking] = useState<"yes" | "no">("no");
  const [roommate, setRoommate] = useState<"yes" | "no">("no");
  const [message, setMessage] = useState("");
  const set = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  return (
    <Screen>
      <Title>Accommodation</Title>
      <Field label="City" value={form.city} onChange={(value) => set("city", value)} />
      <Field label="Area" value={form.area} onChange={(value) => set("area", value)} />
      <Field label="Postcode or district" value={form.postcodeDistrict} onChange={(value) => set("postcodeDistrict", value)} />
      <Muted>Accommodation type</Muted>
      <View style={styles.wrap}>{accommodationTypes.map((item) => <Chip key={item} label={item} selected={form.accommodationType === item} onPress={() => set("accommodationType", item)} />)}</View>
      <Muted>Monthly budget</Muted>
      <View style={styles.wrap}>{budgets.map((item) => <Chip key={item} label={item} selected={form.budget === item} onPress={() => set("budget", item)} />)}</View>
      <Field label="Move-in date" value={form.moveInDate} onChange={(value) => set("moveInDate", value)} placeholder="YYYY-MM-DD" />
      <Muted>Length of stay</Muted>
      <View style={styles.wrap}>{stayLengths.map((item) => <Chip key={item} label={item} selected={form.stayLength === item} onPress={() => set("stayLength", item)} />)}</View>
      <Field label="Occupants" value={form.occupants} onChange={(value) => set("occupants", value)} />
      <View style={styles.wrap}>{["Furnished", "Unfurnished", "No Preference"].map((item) => <Chip key={item} label={item} selected={form.furnished === item} onPress={() => set("furnished", item)} />)}</View>
      <Pressable onPress={() => setBills((value) => !value)}><Text style={styles.link}>{bills ? "Bills included" : "Bills not required"}</Text></Pressable>
      <Pressable onPress={() => setStudent((value) => !value)}><Text style={styles.link}>{student ? "Student" : "Not a student"}</Text></Pressable>
      {student ? <Field label="University" value={form.university} onChange={(value) => set("university", value)} /> : null}
      <View style={styles.wrap}><Chip label="Pets yes" selected={pets === "yes"} onPress={() => setPets("yes")} /><Chip label="Pets no" selected={pets === "no"} onPress={() => setPets("no")} /><Chip label="Parking yes" selected={parking === "yes"} onPress={() => setParking("yes")} /><Chip label="Parking no" selected={parking === "no"} onPress={() => setParking("no")} /><Chip label="Roommate yes" selected={roommate === "yes"} onPress={() => setRoommate("yes")} /><Chip label="Roommate no" selected={roommate === "no"} onPress={() => setRoommate("no")} /></View>
      <Field label="Notes" value={form.notes} onChange={(value) => set("notes", value)} multiline />
      {message ? <Muted>{message}</Muted> : null}
      <Button label="Send request" onPress={() => void api("/api/accommodation/requests", { method: "POST", body: JSON.stringify({ fullName: `${me.user.firstName} ${me.user.lastName}`.trim(), email: me.user.email, phone: me.user.phone, ...form, billsIncluded: bills, student, pets, parking, roommate }) }).then(() => setMessage("Request received.")).catch((error: Error) => setMessage(error.message))} />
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
  const [days, setDays] = useState<string[]>(["Monday"]);
  const [times, setTimes] = useState<string[]>(["Morning"]);
  const [transmission, setTransmission] = useState("Manual");
  const [lessonCount, setLessonCount] = useState("10");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  function toggle(list: string[], value: string, set: (next: string[]) => void) {
    set(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  }
  return (
    <Screen>
      <Title>Driving lessons</Title>
      <Field label="City" value={city} onChange={setCity} />
      <Field label="Postcode" value={postcode} onChange={setPostcode} />
      <Muted>Days</Muted>
      <View style={styles.wrap}>{["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day) => <Chip key={day} label={day} selected={days.includes(day)} onPress={() => toggle(days, day, setDays)} />)}</View>
      <Muted>Times</Muted>
      <View style={styles.wrap}>{["Morning", "Afternoon", "Evening", "Flexible"].map((item) => <Chip key={item} label={item} selected={times.includes(item)} onPress={() => toggle(times, item, setTimes)} />)}</View>
      <View style={styles.wrap}><Chip label="Manual" selected={transmission === "Manual"} onPress={() => setTransmission("Manual")} /><Chip label="Automatic" selected={transmission === "Automatic"} onPress={() => setTransmission("Automatic")} /></View>
      <Field label="Number of lessons" value={lessonCount} onChange={setLessonCount} keyboard="numeric" />
      <Field label="Notes" value={notes} onChange={setNotes} multiline />
      {message ? <Muted>{message}</Muted> : null}
      <Button label="Send request" onPress={() => void api<{ message?: string }>("/api/driving-lessons", { method: "POST", body: JSON.stringify({ city, postcode, days, times, transmission, lessonCount, notes }) }).then((body) => setMessage(body.message || "Request received.")).catch((error: Error) => setMessage(error.message))} />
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
      <Field label="Experience country" value={values.experienceCountry} onChange={(value) => set("experienceCountry", value)} />
      <View style={styles.wrap}>{["No Experience", "Less than 1 Year", "1–3 Years", "3–5 Years", "5–10 Years", "More than 10 Years"].map((item) => <Chip key={item} label={item} selected={values.experienceYears === item} onPress={() => set("experienceYears", item)} />)}</View>
      <View style={styles.wrap}>{["Learn a completely new skill", "Improve my current skills", "Change careers", "Gain a UK-recognised qualification", "Start a business", "Become self-employed", "Not sure yet"].map((item) => <Chip key={item} label={item} selected={values.goal === item} onPress={() => set("goal", item)} />)}</View>
      <View style={styles.wrap}>{["Online", "In-person", "Hybrid", "No Preference"].map((item) => <Chip key={item} label={item} selected={values.method === item} onPress={() => set("method", item)} />)}</View>
      <View style={styles.wrap}>{["Full-time", "Part-time", "Evening Classes", "Weekend Classes", "Flexible Learning"].map((item) => <Chip key={item} label={item} selected={values.schedule === item} onPress={() => set("schedule", item)} />)}</View>
      <View style={styles.wrap}>{["Less than 1 Month", "1–3 Months", "3–6 Months", "6–12 Months", "More than 1 Year"].map((item) => <Chip key={item} label={item} selected={values.duration === item} onPress={() => set("duration", item)} />)}</View>
      <View style={styles.wrap}>{["Certificate", "Diploma", "Degree", "Professional Certification", "Apprenticeship", "No Preference"].map((item) => <Chip key={item} label={item} selected={values.qualification === item} onPress={() => set("qualification", item)} />)}</View>
      {message ? <Muted>{message}</Muted> : null}
      <Button label="Send request" onPress={() => void api<{ message?: string }>("/api/skills/requests", { method: "POST", body: JSON.stringify(values) }).then((body) => setMessage(body.message || "Request received.")).catch((error: Error) => setMessage(error.message))} />
      <Button label="Back" tone="ghost" onPress={back} />
    </Screen>
  );
}

function ItForm({ back }: { back: () => void }) {
  const [deviceType, setDeviceType] = useState("Windows Laptop");
  const [brand, setBrand] = useState("Other");
  const [model, setModel] = useState("");
  const [system, setSystem] = useState("");
  const [age, setAge] = useState("");
  const [support, setSupport] = useState("General troubleshooting");
  const [method, setMethod] = useState("Remote Desktop Support");
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState("");
  return (
    <Screen>
      <Title>Remote IT support</Title>
      <View style={styles.wrap}>{["Windows Laptop", "Windows Desktop", "MacBook", "iMac", "Linux Computer", "Chromebook", "Android Phone", "iPhone", "iPad", "Android Tablet", "Other"].map((item) => <Chip key={item} label={item} selected={deviceType === item} onPress={() => setDeviceType(item)} />)}</View>
      <View style={styles.wrap}>{["Dell", "HP", "Lenovo", "ASUS", "Acer", "Apple", "Samsung", "Huawei", "Microsoft Surface", "Toshiba", "Other"].map((item) => <Chip key={item} label={item} selected={brand === item} onPress={() => setBrand(item)} />)}</View>
      <Field label="Device model" value={model} onChange={setModel} />
      <Field label="Operating system" value={system} onChange={setSystem} />
      <Field label="Device age" value={age} onChange={setAge} />
      <View style={styles.wrap}>{["Laptop running slowly", "Virus removal", "General troubleshooting", "Windows updates", "Storage clean-up"].map((item) => <Chip key={item} label={item} selected={support === item} onPress={() => setSupport(item)} />)}</View>
      <View style={styles.wrap}>{["Remote Desktop Support", "Video Call", "Phone Call", "Live Chat"].map((item) => <Chip key={item} label={item} selected={method === item} onPress={() => setMethod(item)} />)}</View>
      <Field label="Describe the issue" value={description} onChange={setDescription} multiline />
      <Muted>Use at least 100 characters so the technician can prepare.</Muted>
      {message ? <Muted>{message}</Muted> : null}
      <Button label="Send request" onPress={() => void api<{ reference?: string }>("/api/it-support/requests", { method: "POST", body: JSON.stringify({ deviceType, deviceBrand: brand, deviceModel: model, operatingSystem: system, deviceAge: age, supportTypes: [support], softwareItems: [], trainingItems: [], otherIssue: description, description, supportMethod: method }) }).then((body) => setMessage(body.reference ? `Request ${body.reference} received.` : "Request received.")).catch((error: Error) => setMessage(error.message))} />
      <Button label="Back" tone="ghost" onPress={back} />
    </Screen>
  );
}

function DocumentForm({ back }: { back: () => void }) {
  const [serviceType, setServiceType] = useState("translate");
  const [documentType, setDocumentType] = useState("Passport");
  const [title, setTitle] = useState("");
  const [from, setFrom] = useState("French");
  const [to, setTo] = useState("English");
  const [instructions, setInstructions] = useState("");
  const [message, setMessage] = useState("");
  const [requestId, setRequestId] = useState("");
  return (
    <Screen>
      <Title>Document translation</Title>
      <View style={styles.wrap}>{[["translate", "Translate"], ["explain", "Explain"], ["translate_explain", "Translate and explain"], ["review", "Review"]].map(([value, label]) => <Chip key={value} label={label} selected={serviceType === value} onPress={() => setServiceType(value)} />)}</View>
      <View style={styles.wrap}>{["Passport", "Birth Certificate", "Academic Certificate", "Visa Document", "Home Office Letter", "Tenancy Agreement", "Other"].map((item) => <Chip key={item} label={item} selected={documentType === item} onPress={() => setDocumentType(item)} />)}</View>
      <Field label="Document title" value={title} onChange={setTitle} />
      <Muted>Original language</Muted>
      <View style={styles.wrap}>{documentLanguages.map((item) => <Chip key={`from-${item}`} label={item} selected={from === item} onPress={() => setFrom(item)} />)}</View>
      <Muted>Translate into</Muted>
      <View style={styles.wrap}>{documentLanguages.map((item) => <Chip key={`to-${item}`} label={item} selected={to === item} onPress={() => setTo(item)} />)}</View>
      <Field label="Instructions" value={instructions} onChange={setInstructions} multiline />
      {message ? <Muted>{message}</Muted> : null}
      <Button label="Send request" onPress={() => void api<{ id?: string }>("/api/documents/requests", { method: "POST", body: JSON.stringify({ serviceType, documentType, documentTitle: title, originalLanguage: from, targetLanguage: to, instructions }) }).then(async (body) => { setMessage("Request received."); if (body.id) { setRequestId(body.id); const checkout = await api<{ url?: string }>("/api/documents/checkout", { method: "POST", body: JSON.stringify({ requestId: body.id }) }).catch(() => ({ url: undefined })); if (checkout.url) await WebBrowser.openBrowserAsync(checkout.url); } }).catch((error: Error) => setMessage(error.message))} />
      {requestId ? <Button label="Upload document" tone="ghost" onPress={() => void uploadDocument(requestId).then(() => setMessage("Document uploaded.")).catch((error: Error) => setMessage(error.message))} /> : null}
      <Button label="Back" tone="ghost" onPress={back} />
    </Screen>
  );
}

function CleaningForm({ me, back }: { me: Me; back: () => void }) {
  const [form, setForm] = useState({ houseNumber: "", street: "", area: "", city: me.user.city, postcode: me.user.postcode, propertyType: "Flat", bedrooms: "1", bathrooms: "1", cleaningType: "Regular Cleaning", preferredDate: "", preferredTime: "10:00", durationHours: "2" });
  const [message, setMessage] = useState("");
  const set = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  return (
    <Screen>
      <Title>Cleaning</Title>
      <Field label="House number" value={form.houseNumber} onChange={(value) => set("houseNumber", value)} />
      <Field label="Street" value={form.street} onChange={(value) => set("street", value)} />
      <Field label="Area" value={form.area} onChange={(value) => set("area", value)} />
      <Field label="City" value={form.city} onChange={(value) => set("city", value)} />
      <Field label="Postcode" value={form.postcode} onChange={(value) => set("postcode", value)} />
      <View style={styles.wrap}>{["Flat", "Apartment", "House", "Shared House", "Office", "Other"].map((item) => <Chip key={item} label={item} selected={form.propertyType === item} onPress={() => set("propertyType", item)} />)}</View>
      <Field label="Bedrooms" value={form.bedrooms} onChange={(value) => set("bedrooms", value)} />
      <Field label="Bathrooms" value={form.bathrooms} onChange={(value) => set("bathrooms", value)} />
      <View style={styles.wrap}>{["Regular Cleaning", "Deep Cleaning", "End of Tenancy Cleaning", "Move-in Cleaning", "One-off Cleaning"].map((item) => <Chip key={item} label={item} selected={form.cleaningType === item} onPress={() => set("cleaningType", item)} />)}</View>
      <Field label="Preferred date" value={form.preferredDate} onChange={(value) => set("preferredDate", value)} placeholder="YYYY-MM-DD" />
      <Field label="Preferred time" value={form.preferredTime} onChange={(value) => set("preferredTime", value)} placeholder="HH:MM" />
      <Field label="Duration hours" value={form.durationHours} onChange={(value) => set("durationHours", value)} keyboard="numeric" />
      {message ? <Muted>{message}</Muted> : null}
      <Button label="Send request" onPress={() => void api<{ message?: string; id?: string }>("/api/cleaning/bookings", { method: "POST", body: JSON.stringify({ ...form, durationHours: Number(form.durationHours), source: "request" }) }).then((body) => setMessage(body.message || "Request received.")).catch((error: Error) => setMessage(error.message))} />
      <Button label="Back" tone="ghost" onPress={back} />
    </Screen>
  );
}

function CvForm({ back }: { back: () => void }) {
  const [option, setOption] = useState<"new_cv" | "existing_cv">("new_cv");
  const [industry, setIndustry] = useState("Other");
  const [cvFile, setCvFile] = useState<{ uri: string; name: string; mimeType?: string } | null>(null);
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
    form.append("option", option);
    form.append("jobTitle", jobTitle);
    form.append("industry", industry);
    form.append("questionnaire", JSON.stringify({ roleDescription: role, personalProfile: profile, jobs: [{ jobTitle, companyName: company, country: "United Kingdom", startDate: "", endDate: "", responsibilities: role, achievements: "" }], education: [{ qualification, institution, country: "United Kingdom", graduationYear: "" }], skills }));
    if (option === "existing_cv" && cvFile) form.append("cv", { uri: cvFile.uri, name: cvFile.name, type: cvFile.mimeType || "application/pdf" } as unknown as Blob);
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
      <View style={styles.wrap}><Chip label="Create a new CV" selected={option === "new_cv"} onPress={() => setOption("new_cv")} /><Chip label="Improve my CV" selected={option === "existing_cv"} onPress={() => setOption("existing_cv")} /></View>
      {option === "existing_cv" ? <><View style={styles.wrap}>{["Care", "Healthcare", "Education", "IT and software", "Engineering", "Construction", "Finance", "Retail", "Hospitality", "Logistics", "Administration", "Public sector", "Other"].map((item) => <Chip key={item} label={item} selected={industry === item} onPress={() => setIndustry(item)} />)}</View><Button label={cvFile ? cvFile.name : "Upload CV"} tone="ghost" onPress={() => void DocumentPicker.getDocumentAsync({ type: ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"], copyToCacheDirectory: true }).then((result) => { if (!result.canceled && result.assets[0]) setCvFile(result.assets[0]); })} /></> : null}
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
  const [code, setCode] = useState("");
  const [city, setCity] = useState("");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => { void api<typeof body>("/api/sponsorship").then(setBody).catch((error: Error) => setMessage(error.message)); }, []);
  return (
    <Screen>
      <Title>Sponsorship Update</Title>
      {body?.priceLabel ? <Muted>{body.priceLabel}</Muted> : null}
      {(body?.updates ?? []).map((item) => <Card key={item.id}><Text style={styles.cardTitle}>{item.title}</Text><Muted>{item.body}</Muted></Card>)}
      <Field label="Access code" value={code} onChange={setCode} />
      <Button label="Redeem code" tone="ghost" onPress={() => void api("/api/sponsorship", { method: "POST", body: JSON.stringify({ action: "redeem", code }) }).then(() => setMessage("Code redeemed.")).catch((error: Error) => setMessage(error.message))} />
      <Field label="City" value={city} onChange={setCity} />
      <Field label="Notes" value={notes} onChange={setNotes} multiline />
      <Button label="Request an update" tone="ghost" onPress={() => void api("/api/sponsorship", { method: "POST", body: JSON.stringify({ action: "request", city, notes }) }).then(() => setMessage("Request sent.")).catch((error: Error) => setMessage(error.message))} />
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
      <Button label="Save this search" onPress={() => void api("/api/recruitment/activity", { method: "PUT", body: JSON.stringify({ searches: [query], saved: query ? [...saved, query] : saved }) }).then(() => { setSaved((current) => query ? [...current, query] : current); setMessage("Search saved."); }).catch((error: Error) => setMessage(error.message))} />
      {saved.map((item) => <Card key={item}><Text>{item}</Text></Card>)}
      {message ? <Muted>{message}</Muted> : null}
    </Screen>
  );
}

function RequestDetail({ id, open }: { id: string; open: (name: string, id?: string) => void }) {
  const [detail, setDetail] = useState<RequestRow | null>(null);
  const [reply, setReply] = useState("");
  const [message, setMessage] = useState("");
  const [instructors, setInstructors] = useState<{ id: string; name: string }[]>([]);
  async function load() {
    const body = await api<{ request?: RequestRow } & RequestRow>(`/api/requests/${id}`);
    setDetail(body.request ?? body);
  }
  useEffect(() => {
    void load().catch((error: Error) => setMessage(error.message));
    void api<{ instructors?: { id: string; name: string }[] }>(`/api/requests/${id}`).then((body) => setInstructors(body.instructors ?? [])).catch(() => undefined);
  }, [id]);
  if (!detail) return <Screen><Busy show /><Muted>{message}</Muted></Screen>;
  return (
    <Screen>
      <Title>{detail.title}</Title>
      <Pill label={detail.status.replaceAll("_", " ")} tone={statusTone(detail.status)} />
      <Muted>{detail.summary}</Muted>
      <Muted>{detail.id}</Muted>
      {(detail.messages ?? []).map((item) => <Card key={item.id}><Muted>{item.name}</Muted><Text>{item.body}</Text></Card>)}
      {detail.adminReply ? <Card><Muted>Support</Muted><Text>{detail.adminReply}</Text></Card> : null}
      {instructors.map((item) => <Button key={item.id} label={`Choose ${item.name}`} tone="ghost" onPress={() => void api("/api/driving-lessons/choose", { method: "POST", body: JSON.stringify({ id, instructorId: item.id }) }).then(() => setMessage("Instructor chosen.")).catch((error: Error) => setMessage(error.message))} />)}
      <Field label="Message" value={reply} onChange={setReply} multiline />
      <Button label="Send" onPress={() => void api("/api/requests", { method: "POST", body: JSON.stringify({ id, message: reply }) }).then(() => { setReply(""); return load(); }).catch((error: Error) => setMessage(error.message))} />
      {detail.kind === "pickup" ? <Button label="Open trip" tone="ghost" onPress={() => open("trip", id)} /> : null}
      {detail.kind === "accommodation" ? <AccommodationStay id={id} /> : null}
      {detail.kind === "removals" && detail.status === "awaiting_payment" ? <Button label="Pay for removals" onPress={() => void api<{ url?: string }>("/api/removals/checkout", { method: "POST", body: JSON.stringify({ id }) }).then(async (body) => { if (body.url) await WebBrowser.openBrowserAsync(body.url); }).catch((error: Error) => setMessage(error.message))} /> : null}
      {detail.kind === "translation" || detail.kind === "documents" ? <Button label="Upload document" tone="ghost" onPress={() => void uploadDocument(id).then(() => setMessage("Document uploaded.")).catch((error: Error) => setMessage(error.message))} /> : null}
      {message ? <Muted>{message}</Muted> : null}
    </Screen>
  );
}

function DocumentDetail({ id }: { id: string }) {
  const [item, setItem] = useState<{ documentTitle?: string; status?: string; reference?: string; instructions?: string } | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => {
    void api<{ requests?: { id: string; documentTitle?: string; status?: string; reference?: string; instructions?: string }[] }>("/api/documents/requests").then((body) => setItem((body.requests ?? []).find((row) => row.id === id) ?? null)).catch((error: Error) => setMessage(error.message));
  }, [id]);
  return (
    <Screen>
      <Title>{item?.documentTitle || "Document request"}</Title>
      <Pill label={item?.status || "Loading"} />
      <Muted>{item?.reference || id}</Muted>
      {item?.instructions ? <Muted>{item.instructions}</Muted> : null}
      <Button label="Upload document" onPress={() => void uploadDocument(id).then(() => setMessage("Document uploaded.")).catch((error: Error) => setMessage(error.message))} />
      <Button label="Pay" tone="ghost" onPress={() => void api<{ url?: string }>("/api/documents/checkout", { method: "POST", body: JSON.stringify({ requestId: id }) }).then(async (body) => { if (body.url) await WebBrowser.openBrowserAsync(body.url); }).catch((error: Error) => setMessage(error.message))} />
      {message ? <Muted>{message}</Muted> : null}
    </Screen>
  );
}

async function uploadDocument(requestId: string) {
  const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
  const asset = picked.assets?.[0];
  if (!asset) return;
  const started = await api<{ signedUrl?: string; path?: string }>("/api/documents/upload", { method: "POST", body: JSON.stringify({ requestId, fileName: asset.name, fileSize: asset.size ?? 0, contentType: asset.mimeType || "application/octet-stream" }) });
  if (!started.signedUrl || !started.path) throw new Error("The upload could not be started.");
  const put = await fetch(started.signedUrl, { method: "PUT", headers: { "Content-Type": asset.mimeType || "application/octet-stream" }, body: await fileBytes(asset.uri) });
  if (!put.ok) throw new Error("The document could not be uploaded.");
  await api("/api/documents/upload", { method: "POST", body: JSON.stringify({ action: "record", requestId, path: started.path, fileName: asset.name, fileSize: asset.size ?? 0 }) });
}

function AccommodationStay({ id }: { id: string }) {
  const [stay, setStay] = useState<{ stageLabel?: string; message?: string; stage?: string; options?: { id: string; name: string; address: string; pricePence: number; description?: string }[]; totalLabel?: string } | null>(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  async function load() {
    const body = await api<{ stay?: typeof stay }>(`/api/accommodation/workflow?id=${encodeURIComponent(id)}`);
    setStay(body.stay ?? null);
  }
  useEffect(() => { void load().catch((error: Error) => setNote(error.message)); }, [id]);
  if (!stay) return note ? <Muted>{note}</Muted> : <Busy show />;
  return (
    <View style={{ gap: 10 }}>
      <Heading>Accommodation progress</Heading>
      <Pill label={stay.stageLabel || stay.stage || "Submitted"} />
      {stay.message ? <Muted>{stay.message}</Muted> : null}
      {(stay.options ?? []).map((option) => (
        <Card key={option.id}>
          <Text style={styles.cardTitle}>{option.name}</Text>
          <Muted>{option.address}</Muted>
          <Muted>{money(option.pricePence)}</Muted>
          {option.description ? <Muted>{option.description}</Muted> : null}
          <Button label="Choose this home" onPress={() => void api("/api/accommodation/workflow", { method: "POST", body: JSON.stringify({ id, action: "accept", optionId: option.id, agreed: true }) }).then(load).catch((error: Error) => setNote(error.message))} />
        </Card>
      ))}
      {(stay.options ?? []).length ? <><Field label="Why these options do not work" value={reason} onChange={setReason} /><Button label="Ask for other options" tone="ghost" onPress={() => void api("/api/accommodation/workflow", { method: "POST", body: JSON.stringify({ id, action: "decline", reason }) }).then(load).catch((error: Error) => setNote(error.message))} /></> : null}
      {stay.stage === "payment_required" ? <Button label={stay.totalLabel ? `Pay ${stay.totalLabel}` : "Pay for this stay"} onPress={() => void api<{ url?: string }>("/api/accommodation/workflow/checkout", { method: "POST", body: JSON.stringify({ id }) }).then(async (body) => { if (body.url) await WebBrowser.openBrowserAsync(body.url); }).catch((error: Error) => setNote(error.message))} /> : null}
      {note ? <Muted>{note}</Muted> : null}
    </View>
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

function TripDetail({ id, me, open }: { id: string; me: Me; open: (name: string, id?: string) => void }) {
  const [booking, setBooking] = useState<{ status?: string; reference?: string; totalPence?: number; vehicleName?: string; destination?: { label?: string; lat?: number; lng?: number }; flight?: { airportLabel?: string; arrivalDate?: string; arrivalTime?: string }; driver?: { name?: string; phone?: string; registration?: string; model?: string; rating?: number; verified?: boolean; photoUrl?: string } | null } | null>(null);
  const [live, setLive] = useState<{ lat?: number; lng?: number; etaMinutes?: number } | null>(null);
  const [chat, setChat] = useState("");
  const [messages, setMessages] = useState<{ id?: string; body?: string; message?: string; name?: string }[]>([]);
  const [note, setNote] = useState("");
  async function load() {
    const body = await api<{ booking?: typeof booking }>(`/api/pickup/bookings/${id}`);
    setBooking(body.booking ?? null);
    const thread = await api<{ messages?: typeof messages }>(`/api/ride-chat?id=${encodeURIComponent(id)}`).catch(() => ({ messages: [] }));
    setMessages(thread.messages ?? []);
  }
  useEffect(() => {
    void load().catch(() => undefined);
    const timer = setInterval(() => {
      void api<{ driver?: { lat?: number; lng?: number }; etaMinutes?: number }>(`/api/pickup/bookings/${id}/live?email=${encodeURIComponent(me.user.email)}`).then((body) => setLive({ lat: body.driver?.lat, lng: body.driver?.lng, etaMinutes: body.etaMinutes })).catch(() => undefined);
    }, 8000);
    return () => clearInterval(timer);
  }, [id, me.user.email]);
  const lat = live?.lat ?? booking?.destination?.lat ?? 51.5;
  const lng = live?.lng ?? booking?.destination?.lng ?? -0.12;
  const steps = ["Booking confirmed", "Driver assigned", "Driver on the way", "Trip started", "Completed"];
  const status = (booking?.status || "").toLowerCase();
  const progress = status.includes("complete") ? 5 : status.includes("start") || status.includes("picked") ? 4 : status.includes("prepar") || status.includes("way") ? 3 : booking?.driver ? 2 : 1;
  return (
    <Screen>
      <Title>Airport pickup</Title>
      <Pill label={booking?.status || "Loading"} tone={statusTone(booking?.status || "")} />
      <Muted>{booking?.reference || id}</Muted>
      <Muted>{booking?.flight?.airportLabel} → {booking?.destination?.label}</Muted>
      <Muted>{[booking?.flight?.arrivalDate, booking?.flight?.arrivalTime].filter(Boolean).join(" · ")}</Muted>
      {booking?.totalPence ? <Muted>{money(booking.totalPence)}</Muted> : null}
      <TripMap lat={lat} lng={lng} />
      {live?.etaMinutes ? <Card><Muted>Estimated arrival</Muted><Text style={styles.eta}>{live.etaMinutes} min</Text></Card> : null}
      <Card>
        <Muted>Trip progress</Muted>
        {steps.map((step, index) => <Text key={step} style={[styles.step, index < progress && styles.stepOn]}>{step}</Text>)}
      </Card>
      {booking?.driver ? (
        <Card>
          <View style={styles.rowBetween}><Text style={styles.cardTitle}>{booking.driver.name}</Text>{booking.driver.verified ? <Pill label="Verified driver" tone="green" /> : null}</View>
          <Muted>{[booking.driver.model, booking.driver.registration, booking.vehicleName].filter(Boolean).join(" · ")}</Muted>
          {booking.driver.rating ? <Muted>Rating {booking.driver.rating}</Muted> : null}
          <View style={styles.actions}>
            {booking.driver.phone ? <Button label="Call" onPress={() => void Linking.openURL(`tel:${booking.driver?.phone}`)} /> : null}
            <Button label="Emergency" tone="danger" onPress={() => void Linking.openURL("tel:999")} />
          </View>
        </Card>
      ) : <Muted>A driver is assigned before you land.</Muted>}
      <Heading>Message driver</Heading>
      {messages.map((item, index) => <Card key={item.id || String(index)}><Muted>{item.name || "Chat"}</Muted><Text>{item.body || item.message}</Text></Card>)}
      <Field label="Message" value={chat} onChange={setChat} />
      <Button label="Send message" tone="ghost" onPress={() => void api("/api/ride-chat", { method: "POST", body: JSON.stringify({ id, message: chat }) }).then(() => { setChat(""); return load(); }).catch((error: Error) => setNote(error.message))} />
      <Button label="Share my location" tone="ghost" onPress={() => void Location.requestForegroundPermissionsAsync().then(async (permission) => { if (!permission.granted) throw new Error("Location permission is needed to share your position."); const position = await Location.getCurrentPositionAsync({}); await api(`/api/pickup/bookings/${id}/live`, { method: "POST", body: JSON.stringify({ email: me.user.email, latitude: position.coords.latitude, longitude: position.coords.longitude }) }); setNote("Location shared."); }).catch((error: Error) => setNote(error.message))} />
      <Button label="Confirm trip" tone="ghost" onPress={() => void api(`/api/pickup/bookings/${id}`, { method: "POST", body: JSON.stringify({ email: me.user.email, action: "confirm" }) }).then(() => load()).catch((error: Error) => setNote(error.message))} />
      <Button label="Cancel booking" tone="danger" onPress={() => void api(`/api/pickup/bookings/${id}`, { method: "POST", body: JSON.stringify({ email: me.user.email, action: "cancel" }) }).then(() => load()).catch((error: Error) => setNote(error.message))} />
      <Button label="Leave a review" tone="ghost" onPress={() => open("reviews")} />
      {note ? <Muted>{note}</Muted> : null}
    </Screen>
  );
}

function Payments() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [message, setMessage] = useState("");
  async function load() {
    const body = await api<{ payments: Payment[] }>("/api/payments");
    setPayments(body.payments ?? []);
  }
  useEffect(() => { void load().catch(() => setPayments([])); }, []);
  return (
    <Screen>
      <Title>Payments</Title>
      <Muted>Payment history, receipts, and refund status from the same account as the website.</Muted>
      {payments.map((payment) => (
        <Card key={payment.id}>
          <Text style={styles.cardTitle}>{payment.service || "Payment"}</Text>
          <Pill label={payment.status} tone={statusTone(payment.status)} />
          <Muted>{payment.amountPence ? money(payment.amountPence) : ""} {payment.receiptNumber || payment.paymentReference || payment.reference || payment.id}</Muted>
          {payment.refundStatus ? <Muted>Refund: {payment.refundStatus}</Muted> : null}
          {payment.createdAt ? <Muted>{when(payment.createdAt)}</Muted> : null}
          <Button label="Receipt" tone="ghost" onPress={() => void Linking.openURL(`${SITE_URL}/api/payments/receipt?id=${encodeURIComponent(payment.id)}`)} />
          {payment.status !== "paid" ? <Button label="Pay now" onPress={() => void api<{ url?: string }>("/api/payments", { method: "POST", body: JSON.stringify({ paymentId: payment.id }) }).then(async (body) => { if (body.url) await WebBrowser.openBrowserAsync(body.url); }).catch((error: Error) => setMessage(error.message))} /> : null}
          {payment.status === "paid" ? <Button label="Request refund" tone="ghost" onPress={() => void api<{ message?: string }>("/api/payments", { method: "POST", body: JSON.stringify({ paymentId: payment.id, action: "refund" }) }).then((body) => { setMessage(body.message || "Refund requested."); return load(); }).catch((error: Error) => setMessage(error.message))} /> : null}
        </Card>
      ))}
      {message ? <Muted>{message}</Muted> : null}
      {payments.length === 0 ? <EmptyState icon="card-outline" title="No payments yet" body="Receipts appear here after you pay for a service." /> : null}
    </Screen>
  );
}

function Help({ open }: { open: (name: string, id?: string) => void }) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [message, setMessage] = useState("");
  const [tickets, setTickets] = useState<RequestRow[]>([]);
  useEffect(() => { void api<{ requests: RequestRow[] }>("/api/requests").then((result) => setTickets((result.requests ?? []).filter((item) => item.kind === "support"))).catch(() => undefined); }, []);
  return (
    <Screen>
      <Title>Help Centre</Title>
      <Card><Text style={styles.cardTitle}>How do I book an airport pickup?</Text><Muted>Open Services, choose Airport Pickup, then follow the steps through to payment.</Muted></Card>
      <Card><Text style={styles.cardTitle}>Where are my requests?</Text><Muted>Open Bookings to see every request, its status, and the booking reference.</Muted></Card>
      <Field label="Ask a question" value={question} onChange={setQuestion} multiline />
      <Button label="Get an answer" tone="ghost" onPress={() => void api<{ content?: string; message?: string }>("/api/help/ask", { method: "POST", body: JSON.stringify({ question }) }).then((result) => setAnswer(result.content || result.message || "No answer was returned.")).catch((error: Error) => setAnswer(error.message))} />
      {answer ? <Card><Text>{answer}</Text></Card> : null}
      <Heading>Ticket history</Heading>
      {tickets.map((item) => <ListRow key={item.id} icon="chatbox-outline" title={item.title} subtitle={item.status} onPress={() => open("request", item.id)} />)}
      <Heading>Contact support</Heading>
      <Field label="Subject" value={subject} onChange={setSubject} />
      <Field label="Message" value={body} onChange={setBody} multiline />
      {message ? <Muted>{message}</Muted> : null}
      <Button label="Send ticket" onPress={() => void api<{ message?: string }>("/api/support/tickets", { method: "POST", body: JSON.stringify({ subject, message: body }) }).then((result) => setMessage(result.message || "Ticket sent.")).catch((error: Error) => setMessage(error.message))} />
      <Muted>Live chat will use SettlingAI and support tickets already on your account.</Muted>
      <Button label="Open SettlingAI" tone="ghost" onPress={() => open("assistant")} />
    </Screen>
  );
}

function Settings({ me, open, onSignedOut, onRefreshMe }: { me: Me; open: (name: string) => void; onSignedOut: () => void; onRefreshMe: () => Promise<void> }) {
  const [message, setMessage] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  return (
    <Screen>
      <Title>Settings</Title>
      <Heading>Account</Heading>
      <ListRow icon="person-outline" title="Personal details" subtitle={me.user.email} onPress={() => open("edit")} />
      <Heading>Security</Heading>
      <ListRow icon="finger-print-outline" title="Face ID or fingerprint" subtitle="Unlock SettlingIN on this phone" onPress={() => void LocalAuthentication.authenticateAsync({ promptMessage: "Turn on device unlock" }).then((result) => { if (result.success) return SecureStore.setItemAsync(BIOMETRIC, "on"); }).then(() => setMessage("Device unlock is on for this phone.")).catch(() => setMessage("Device unlock could not be turned on."))} />
      <Field label="Current password" value={currentPassword} onChange={setCurrentPassword} secure />
      <Field label="New password" value={nextPassword} onChange={setNextPassword} secure />
      <Button label="Change password" tone="ghost" onPress={() => void (async () => { if (nextPassword.length < 8) throw new Error("Use at least 8 characters."); const signed = await supabase.auth.signInWithPassword({ email: me.user.email, password: currentPassword }); if (signed.error) throw new Error("The current password is not right."); const updated = await supabase.auth.updateUser({ password: nextPassword }); if (updated.error) throw new Error(updated.error.message); setMessage("Password changed."); })().catch((error: Error) => setMessage(error.message))} />
      <Heading>Notifications</Heading>
      <ListRow icon="notifications-outline" title="Booking updates" subtitle="Shown in Notifications" onPress={() => open("alerts-home")} />
      <Heading>Privacy</Heading>
      <Card><Muted>Your account data stays on the same SettlingIN backend as the website.</Muted></Card>
      <Heading>Language</Heading>
      <Card><Muted>English</Muted></Card>
      <Heading>Payments</Heading>
      <ListRow icon="card-outline" title="Payment history" subtitle="Receipts and refunds" onPress={() => open("payments")} />
      <Heading>Help</Heading>
      <ListRow icon="help-circle-outline" title="Help Centre" subtitle="FAQs and support tickets" onPress={() => open("help")} />
      <Heading>About</Heading>
      <Card><Muted>SettlingIN helps newcomers settle in the UK.</Muted></Card>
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
      <Heading>Services</Heading>
      {(query ? hits : services.slice(0, 6)).map((service) => <ListRow key={service.id} icon={serviceIcons[service.id] || "ellipse-outline"} title={service.title} subtitle={service.body} onPress={() => openService(open, service.id)} />)}
      <Heading>Guides</Heading>
      {(query ? guideHits : guides.slice(0, 4)).map((guide) => <ListRow key={guide.slug} icon="book-outline" title={guide.title} subtitle={guide.body} onPress={() => open("guide", guide.slug)} />)}
    </Screen>
  );
}

function Knowledge({ open }: { open: (name: string, id?: string) => void }) {
  return (
    <Screen>
      <Title>Knowledge Centre</Title>
      {guides.map((guide) => <ListRow key={guide.slug} icon="book-outline" title={guide.title} subtitle={guide.body} onPress={() => open("guide", guide.slug)} />)}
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
    void api("/api/knowledge/events", { method: "POST", body: JSON.stringify({ guideSlug: slug, event: "view", detail: "mobile" }) }).catch(() => undefined);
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

function Checklist({ me }: { me: Me }) {
  const key = `settlingin.checklist.${me.user.email}`;
  const [done, setDone] = useState<string[]>([]);
  useEffect(() => { void AsyncStorage.getItem(key).then((value) => { if (value) setDone(JSON.parse(value) as string[]); }); }, [key]);
  function toggle(id: string) {
    const next = done.includes(id) ? done.filter((item) => item !== id) : [...done, id];
    setDone(next);
    void AsyncStorage.setItem(key, JSON.stringify(next));
  }
  return (
    <Screen>
      <Title>Settlement checklist</Title>
      <Muted>{done.length} of {checklist.length} complete</Muted>
      <Progress step={done.length} total={checklist.length} />
      {checklist.map(([id, label]) => <ListRow key={id} icon={done.includes(id) ? "checkmark-circle" : "ellipse-outline"} title={label} subtitle={done.includes(id) ? "Done" : "Still to do"} onPress={() => toggle(id)} />)}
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
  pane: { ...StyleSheet.absoluteFill },
  hidden: { display: "none" },
  appbar: { minHeight: 56, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.background },
  appActions: { flexDirection: "row" },
  iconBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  brand: { fontSize: 22, fontWeight: "800", color: colors.primary, letterSpacing: -0.5 },
  tabs: { flexDirection: "row", borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card, paddingBottom: 10, paddingTop: 8 },
  tab: { flex: 1, alignItems: "center", minHeight: 48, justifyContent: "center", gap: 2 },
  tabText: { color: colors.muted, fontSize: 11, fontWeight: "700" },
  tabOn: { color: colors.primary },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.tint, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarImage: { width: 52, height: 52 },
  avatarLarge: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.tint, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarLargeImage: { width: 84, height: 84 },
  avatarText: { color: colors.primary, fontWeight: "800", fontSize: 22 },
  profileHero: { alignItems: "center", gap: 8, paddingVertical: 8 },
  search: { minHeight: 52, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 8 },
  searchText: { color: colors.muted, fontSize: 16 },
  banner: { backgroundColor: colors.primary, borderRadius: 20, padding: 18, gap: 8 },
  bannerKicker: { color: "#d6e6ff", fontSize: 11, fontWeight: "700" },
  bannerTitle: { color: "#fff", fontSize: 22, fontWeight: "800" },
  bannerLink: { color: "#fff", fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: { width: "48%", minHeight: 108, borderRadius: 18, padding: 14, gap: 8 },
  tileTitle: { fontWeight: "700", color: colors.foreground },
  tileBody: { color: colors.muted, fontSize: 12 },
  cardTitle: { fontWeight: "700", color: colors.foreground, fontSize: 16 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", gap: 8, alignItems: "center" },
  link: { color: colors.primary, fontWeight: "700" },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  notice: { backgroundColor: colors.card, borderRadius: 18, padding: 16, gap: 6 },
  noticeUnread: { borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.tint },
  map: { height: 280, borderRadius: 20 },
  eta: { fontSize: 28, fontWeight: "800", color: colors.foreground },
  step: { color: colors.muted, fontWeight: "600" },
  stepOn: { color: colors.primary },
  actions: { gap: 8 },
});
