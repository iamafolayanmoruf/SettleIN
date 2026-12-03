"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/marketing/theme";
import type { AccountProfile } from "@/lib/auth/types";
import { changePassword, deleteAccount, signOut, updateAccount } from "@/lib/auth/client";
import { loadDriverDocuments, uploadProfilePhoto } from "@/lib/auth/driver-files";
import { useRouter } from "next/navigation";
import { SettlingAssistant } from "@/components/assistant/chat";
import { DriverVerification } from "@/components/dashboard/driver-verification";
import { MyServiceRequests } from "@/components/requests/mine";
import { VerificationBanner } from "@/components/partner/verification-banner";
import { loadAccountNotices, markAccountNoticesRead, type AccountNotice } from "@/lib/partner/notices";
import { individualTasks, loadBookings, loadChecklist, loadNotices, percent, saveChecklist, saveNotices, setBookingStatus, syncBookings, type ChecklistItem, type Notice } from "@/lib/dashboard/model";
import { AppCard, BookingTable, CheckRow, EmptyMark } from "./individual-home";

export function BookingsView({ account }: { account: AccountProfile }) {
  const [bookings, setBookings] = useState(loadBookings(account.email));
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [page, setPage] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  useEffect(() => {
    void syncBookings(account.email).then(setBookings);
  }, [account.email]);
  const filtered = bookings.filter((booking) => {
    const haystack = `${booking.service} ${booking.date} ${booking.status} ${booking.reference || ""} ${booking.airport || ""} ${booking.destination || ""} ${booking.departureCountry || ""}`.toLowerCase();
    const matchesQuery = haystack.includes(query.trim().toLowerCase());
    const matchesStatus = status === "All" || booking.status === status;
    return matchesQuery && matchesStatus;
  });
  const pageSize = 5;
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visible = filtered.slice(page * pageSize, page * pageSize + pageSize);
  const selected = bookings.find((booking) => booking.id === openId);
  return (
    <PageTitle title="My bookings" lead="Search, filter, and open a booking. A reply from SettlingIN appears here, with a link to continue.">
      <MyServiceRequests />
      <div className="flex flex-col gap-3 sm:flex-row">
        <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} aria-label="Search bookings" placeholder="Search service or date" className="min-h-12 flex-1 rounded-2xl border border-border bg-surface px-4" />
        <select value={status} aria-label="Filter by status" onChange={(event) => { setStatus(event.target.value); setPage(0); }} className="min-h-12 rounded-2xl border border-border bg-surface px-4">
          {["All", "Pending Driver Assignment", "Driver Assigned", "Driver En Route", "Passenger Picked Up", "Trip Completed", "Cancelled"].map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>
      <div className="rounded-[1.75rem] border border-border bg-surface p-6">
        {filtered.length === 0 && bookings.length > 0 ? <p className="text-sm text-muted">Nothing matches that search.</p> : (
          <BookingTable
            bookings={visible}
            actions={(booking) => (
              <>
                <button type="button" className="text-sm font-semibold text-primary" onClick={() => setOpenId(booking.id)}>View details</button>
                {booking.status === "Pending Driver Assignment" || booking.status === "Driver Assigned" || booking.status === "Pending" || booking.status === "Confirmed" ? (
                  <button
                    type="button"
                    className="text-sm font-semibold"
                    onClick={() => {
                      void fetch(`/api/pickup/bookings/${booking.id}`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ email: account.email, action: "cancel" }),
                      }).finally(() => setBookings(setBookingStatus(account.email, booking.id, "Cancelled")));
                    }}
                  >
                    Cancel
                  </button>
                ) : null}
              </>
            )}
          />
        )}
        {filtered.length > pageSize ? (
          <div className="mt-4 flex items-center justify-between text-sm">
            <button type="button" disabled={page === 0} className="font-semibold disabled:opacity-40" onClick={() => setPage((value) => value - 1)}>Previous</button>
            <span>{page + 1} of {pages}</span>
            <button type="button" disabled={page + 1 >= pages} className="font-semibold disabled:opacity-40" onClick={() => setPage((value) => value + 1)}>Next</button>
          </div>
        ) : null}
      </div>
      {selected ? (
        <div className="rounded-[1.75rem] border border-border bg-card p-6" role="region" aria-label="Booking details">
          <h2 className="text-xl font-semibold">{selected.reference || selected.service}</h2>
          <p className="mt-2 text-sm text-muted">{selected.status} · {selected.paymentStatus || "Paid"} · {selected.date} · {selected.amount}</p>
          <p className="mt-3 text-sm leading-6">{selected.departureCountry ? `Flying from ${selected.departureCountry}. ` : ""}{selected.airport || "Pickup"} to {selected.destination || "the saved address"} in a {selected.vehicle || "vehicle"}. Payment reference {selected.paymentReference || "pending"}.</p>
          <button type="button" className="mt-4 text-sm font-semibold text-primary" onClick={() => setOpenId(null)}>Close details</button>
        </div>
      ) : null}
    </PageTitle>
  );
}

export function ChecklistView({ account }: { account: AccountProfile }) {
  const [tasks, setTasks] = useState<ChecklistItem[]>([]);
  useEffect(() => {
    const done = [account.emailVerified ? "email" : "", account.phone ? "profile" : ""].filter(Boolean);
    setTasks(loadChecklist(account.email, individualTasks, done));
  }, [account]);
  useEffect(() => {
    if (tasks.length) saveChecklist(account.email, tasks);
  }, [account.email, tasks]);
  return (
    <PageTitle title="Settlement checklist" lead={`${percent(tasks)}% complete. Tick a step when it is done.`}>
      <ul className="rounded-[1.75rem] border border-border bg-surface p-3">
        {tasks.map((task) => (
          <li key={task.id}>
            <CheckRow task={task} onToggle={() => setTasks((current) => current.map((item) => (item.id === task.id ? { ...item, done: !item.done } : item)))} />
          </li>
        ))}
      </ul>
    </PageTitle>
  );
}

export function ServicesView() {
  const items = [
    ["/airport-pickup", "Airport Pickup", "A named driver when you land."],
    ["/accommodation", "Find accommodation", "Tell us the city, budget, and move-in date."],
    ["/recruitment", "Find Recruitment Agency", "Tell us the work you want. We reply within 24 hours."],
    ["/blog/open-a-uk-bank-account", "Banking guide", "What a new account usually asks for."],
    ["/services#healthcare", "Healthcare guide", "How to register with a GP."],
  ];
  return (
    <PageTitle title="Services" lead="A short list based on a new arrival. Your city will narrow it later.">
      <ul className="grid gap-3">
        {items.map(([href, title, body]) => (
          <li key={title}>
            <Link href={href} className="block rounded-[1.35rem] border border-border bg-surface p-5 transition hover:-translate-y-1">
              <p className="font-semibold">{title}</p>
              <p className="mt-1 text-sm text-muted">{body}</p>
            </Link>
          </li>
        ))}
      </ul>
    </PageTitle>
  );
}

export function AssistantView({ account }: { account: AccountProfile }) {
  return <SettlingAssistant account={account} />;
}

export function NotificationsView({ account }: { account: AccountProfile }) {
  const [items, setItems] = useState<Notice[]>([]);
  const [server, setServer] = useState<AccountNotice[]>([]);
  const [category, setCategory] = useState("All");
  useEffect(() => {
    setItems(loadNotices(account.email));
    void loadAccountNotices().then(setServer);
  }, [account.email]);
  function update(next: Notice[]) {
    setItems(next);
    saveNotices(account.email, next);
  }
  const visible = items.filter((item) => category === "All" || item.category === category);
  const showServer = (category === "All" || category === "Account") && server.length > 0;
  return (
    <PageTitle title="Notifications" lead="Read, clear, or remove an update.">
      <div className="flex flex-wrap items-center gap-2">
        {["All", "Account", "Bookings", "Updates"].map((item) => (
          <button key={item} type="button" aria-pressed={category === item} onClick={() => setCategory(item)} className={`rounded-full px-3 py-2 text-sm font-semibold ${category === item ? "bg-primary text-primary-foreground" : "bg-card"}`}>{item}</button>
        ))}
        <button type="button" className="ml-auto text-sm font-semibold text-primary" onClick={() => { update(items.map((item) => ({ ...item, read: true }))); markAccountNoticesRead(server.map((item) => item.id)); setServer((current) => current.map((item) => ({ ...item, read: true }))); }}>Mark all as read</button>
      </div>
      {visible.length === 0 && !showServer ? (
        <div className="rounded-[1.75rem] border border-border bg-surface px-5 py-10 text-center">
          <EmptyMark />
          <p className="mt-3 font-semibold">You are caught up</p>
          <p className="mt-1 text-sm text-muted">New booking and account updates will land here.</p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {showServer ? server.map((item) => (
            <li key={item.id} className={`rounded-[1.35rem] border border-border bg-surface px-5 py-4 ${item.read ? "opacity-70" : ""}`}>
              <p className="text-xs font-semibold tracking-wide text-primary uppercase">Account{item.read ? "" : " · Unread"}</p>
              <p className="mt-1 font-semibold">{item.title}</p>
              <p className="mt-1 text-sm leading-6 text-muted">{item.body}</p>
            </li>
          )) : null}
          {visible.map((item) => (
            <li key={item.id} className={`rounded-[1.35rem] border border-border bg-surface px-5 py-4 ${item.read ? "opacity-70" : ""}`}>
              <p className="text-xs font-semibold tracking-wide text-primary uppercase">{item.category}{item.read ? "" : " · Unread"}</p>
              <p className="mt-1 font-semibold">{item.title}</p>
              <p className="mt-1 text-sm leading-6 text-muted">{item.body}</p>
              <div className="mt-3 flex gap-4 text-sm font-semibold">
                <button type="button" onClick={() => update(items.map((notice) => (notice.id === item.id ? { ...notice, read: !notice.read } : notice)))}>{item.read ? "Mark unread" : "Mark read"}</button>
                <button type="button" onClick={() => update(items.filter((notice) => notice.id !== item.id))}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </PageTitle>
  );
}

export function ProfileView({ account }: { account: AccountProfile }) {
  return (
    <PageTitle title="Profile" lead={account.accountType === "partner" ? account.partnerRole || "Partner" : "Personal information, security, and this device."}>
      <ProfileEditor account={account} />
    </PageTitle>
  );
}

export function SettingsView({ account }: { account: AccountProfile }) {
  const router = useRouter();
  return (
    <PageTitle title="Settings" lead="Appearance, privacy, and how we reach you.">
      <div className="flex items-center justify-between rounded-[1.35rem] border border-border bg-surface px-5 py-4">
        <div>
          <p className="font-semibold">Appearance</p>
          <p className="text-sm text-muted">Light or dark.</p>
        </div>
        <ThemeToggle />
      </div>
      <div className="rounded-[1.35rem] border border-border bg-surface px-5 py-4">
        <p className="font-semibold">Language</p>
        <p className="mt-1 text-sm text-muted">English (United Kingdom) is the language of this site.</p>
      </div>
      <div className="rounded-[1.35rem] border border-border bg-surface px-5 py-4">
        <p className="font-semibold">Privacy</p>
        <Link href="/privacy" className="mt-2 inline-flex text-sm font-semibold text-primary">Read the privacy policy</Link>
      </div>
      <div className="rounded-[1.35rem] border border-border bg-surface px-5 py-4">
        <p className="font-semibold">Support</p>
        <div className="mt-2 flex flex-wrap gap-4 text-sm font-semibold text-primary">
          <Link href="/help">Help centre</Link>
          <Link href="/contact">Contact support</Link>
        </div>
      </div>
      <button type="button" className="min-h-12 rounded-full bg-card px-5 text-sm font-semibold" onClick={() => void signOut().then(() => router.push("/login"))}>Logout</button>
      <p className="text-sm text-muted">{account.email}</p>
    </PageTitle>
  );
}

export function RequestsView({ account }: { account: AccountProfile }) {
  return (
    <PageTitle title="Booking requests" lead={account.verificationStatus === "approved" ? "Accept or decline a job. Only online partners receive new ones." : "Customer requests are locked until verification is complete."}>
      <div className="rounded-[1.75rem] border border-border bg-surface px-5 py-10 text-center">
        <EmptyMark />
        <p className="mt-3 font-semibold">No requests waiting</p>
        <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-muted">When a newcomer books your service, their name, the date, and the location will show here with Accept, Decline, and View details.</p>
        <p className="mt-3 text-sm text-muted">{account.partnerRole || "Partner"}</p>
      </div>
    </PageTitle>
  );
}

export function EarningsView() {
  return (
    <PageTitle title="Earnings" lead="A clear view of what has been paid, and what is still on the way.">
      <ul className="grid gap-3 sm:grid-cols-2">
        {["Today's earnings", "This week", "This month", "Available balance"].map((label) => (
          <li key={label} className="rounded-[1.35rem] border border-border bg-surface p-5">
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-2 text-3xl font-semibold">£0.00</p>
          </li>
        ))}
      </ul>
    </PageTitle>
  );
}

export function CalendarView() {
  return (
    <PageTitle title="Calendar" lead="Upcoming jobs, in the order they happen.">
      <div className="rounded-[1.75rem] border border-border bg-surface px-5 py-10 text-center">
        <EmptyMark />
        <p className="mt-3 font-semibold">No upcoming jobs</p>
        <p className="mt-1 text-sm text-muted">Accepted bookings will line up here by date.</p>
      </div>
    </PageTitle>
  );
}

export function ReviewsView() {
  return (
    <PageTitle title="Reviews" lead="What customers said after the job.">
      <div className="rounded-[1.75rem] border border-border bg-surface p-6">
        <p className="text-4xl font-semibold">—</p>
        <p className="mt-2 text-sm text-muted">Average rating · 0 reviews</p>
        <div className="mt-6 text-center">
          <EmptyMark />
          <p className="mt-3 text-sm text-muted">Reviews appear after a completed booking.</p>
        </div>
      </div>
    </PageTitle>
  );
}

export function VerificationView({ account }: { account: AccountProfile }) {
  return (
    <PageTitle title="Verification" lead="The status below is the current one. If SettlingIN asks for a document, upload only that file.">
      <DriverVerification account={account} />
    </PageTitle>
  );
}

export function PayoutsView() {
  return (
    <PageTitle title="Payouts" lead="Balance, withdrawals, and where the money is sent.">
      <div className="rounded-[1.75rem] border border-border bg-surface p-6">
        <p className="text-sm text-muted">Available balance</p>
        <p className="mt-2 text-4xl font-semibold">£0.00</p>
        <button type="button" disabled className="mt-4 min-h-11 rounded-full bg-card px-5 text-sm font-semibold opacity-60">
          Withdraw
        </button>
        <h2 className="mt-8 font-semibold">Transaction history</h2>
        <p className="mt-2 text-sm text-muted">No payouts yet.</p>
        <h2 className="mt-6 font-semibold">Bank details</h2>
        <p className="mt-2 text-sm leading-6 text-muted">Add the account that should receive payouts. Nothing is stored until you save it in the app.</p>
      </div>
      <AppCard audience="Withdrawal alerts and job navigation are clearer in the app." />
    </PageTitle>
  );
}

function ProfileEditor({ account }: { account: AccountProfile }) {
  const [firstName, setFirstName] = useState(account.firstName);
  const [lastName, setLastName] = useState(account.lastName);
  const [phone, setPhone] = useState(account.phone);
  const [dateOfBirth, setDateOfBirth] = useState(account.dateOfBirth);
  const [postcode, setPostcode] = useState(account.postcode);
  const [cities, setCities] = useState(account.citiesCovered);
  const [areas, setAreas] = useState(account.areasCovered);
  const [avatarUrl, setAvatarUrl] = useState(account.avatarUrl);
  const [marketing, setMarketing] = useState(account.marketing);
  const [current, setCurrent] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState("");

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    setPending("profile");
    const result = await updateAccount({
      firstName,
      lastName,
      phone,
      marketing,
      dateOfBirth,
      postcode,
      citiesCovered: account.accountType === "partner" ? cities : undefined,
      areasCovered: account.accountType === "partner" ? areas : undefined,
    });
    setPending("");
    setMessage(result.ok ? "Profile saved." : result.message);
  }

  async function savePassword(event: React.FormEvent) {
    event.preventDefault();
    setPending("password");
    const result = await changePassword(current, nextPassword);
    setPending("");
    setMessage(result.ok ? "Password updated." : result.message);
    if (result.ok) {
      setCurrent("");
      setNextPassword("");
    }
  }

  async function removeAccount(event: React.FormEvent) {
    event.preventDefault();
    setPending("delete");
    if (!confirmDelete) {
      setPending("");
      setMessage("Tick the box to confirm you want this account deleted.");
      return;
    }
    const result = await deleteAccount();
    if (!result.ok) {
      setPending("");
      setMessage(result.message);
      return;
    }
    window.location.assign("/login?deleted=1");
  }

  return (
    <div className="grid gap-6">
      {message ? <p role="status" className="text-sm font-semibold">{message}</p> : null}
      <form onSubmit={saveProfile} className="grid gap-3 rounded-[1.75rem] border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Personal information</h2>
        <label className="grid gap-2 text-sm font-medium">
          Profile photo
          <span className="flex items-center gap-4">
            <span className="grid h-16 w-16 place-items-center overflow-hidden rounded-full bg-card text-xs font-semibold">
              {avatarUrl ? <img src={avatarUrl} alt="" className="h-full w-full object-cover" /> : "Photo"}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                setPending("photo");
                void uploadProfilePhoto(account.id, file).then((photo) => {
                  setPending("");
                  if (!photo.ok) setMessage(photo.message);
                  else {
                    setAvatarUrl(photo.avatarUrl);
                    setMessage("Profile photo saved.");
                  }
                });
              }}
            />
          </span>
        </label>
        <label className="grid gap-1 text-sm font-medium">First name<input className="min-h-12 rounded-2xl border border-border bg-background px-4" value={firstName} onChange={(event) => setFirstName(event.target.value)} /></label>
        <label className="grid gap-1 text-sm font-medium">Last name<input className="min-h-12 rounded-2xl border border-border bg-background px-4" value={lastName} onChange={(event) => setLastName(event.target.value)} /></label>
        <label className="grid gap-1 text-sm font-medium">Phone<input className="min-h-12 rounded-2xl border border-border bg-background px-4" value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
        <label className="grid gap-1 text-sm font-medium">Date of birth<input type="date" className="min-h-12 rounded-2xl border border-border bg-background px-4" value={dateOfBirth} onChange={(event) => setDateOfBirth(event.target.value)} /></label>
        <label className="grid gap-1 text-sm font-medium">Postcode<input className="min-h-12 rounded-2xl border border-border bg-background px-4" value={postcode} onChange={(event) => setPostcode(event.target.value)} autoComplete="postal-code" placeholder="SW1A 1AA" /></label>
        {account.accountType === "partner" ? (
          <>
            <label className="grid gap-1 text-sm font-medium">Cities you cover<input className="min-h-12 rounded-2xl border border-border bg-background px-4" value={cities} onChange={(event) => setCities(event.target.value)} placeholder="London, Manchester" /></label>
            <label className="grid gap-1 text-sm font-medium">Areas you cover<input className="min-h-12 rounded-2xl border border-border bg-background px-4" value={areas} onChange={(event) => setAreas(event.target.value)} placeholder="Stratford, Canary Wharf" /></label>
          </>
        ) : null}
        <p className="text-sm text-muted">Email {account.email} · {account.emailVerified ? "Verified" : "Not verified yet"}{account.accountType === "partner" && account.verificationStatus === "approved" ? " · Verification Complete" : ""}</p>
        {account.accountType === "partner" ? <VerificationBanner initialStatus={account.verificationStatus} /> : null}
        {account.accountType === "partner" ? <SavedDocuments userId={account.id} /> : null}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={marketing} onChange={(event) => setMarketing(event.target.checked)} />Email me relocation updates</label>
        <button type="submit" disabled={pending === "profile"} className="min-h-12 w-fit rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">{pending === "profile" ? "Saving…" : "Save profile"}</button>
      </form>
      <form onSubmit={savePassword} className="grid gap-3 rounded-[1.75rem] border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Security</h2>
        <label className="grid gap-1 text-sm font-medium">Current password<input type="password" className="min-h-12 rounded-2xl border border-border bg-background px-4" value={current} onChange={(event) => setCurrent(event.target.value)} /></label>
        <label className="grid gap-1 text-sm font-medium">New password<input type="password" className="min-h-12 rounded-2xl border border-border bg-background px-4" value={nextPassword} onChange={(event) => setNextPassword(event.target.value)} /></label>
        <button type="submit" disabled={pending === "password"} className="min-h-12 w-fit rounded-full bg-card px-5 text-sm font-semibold">{pending === "password" ? "Updating…" : "Change password"}</button>
      </form>
      <section className="rounded-[1.75rem] border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Connected devices</h2>
        <p className="mt-2 text-sm leading-6 text-muted">This browser is signed in. Sign out of other browsers from each device. A device list arrives with the mobile app.</p>
      </section>
      <form onSubmit={removeAccount} className="grid gap-3 rounded-[1.75rem] border border-danger/40 bg-surface p-6">
        <h2 className="text-lg font-semibold">Delete account</h2>
        <p className="text-sm text-muted">This deletes the account and the profile, documents, bookings, requests, and messages stored for it. This cannot be undone.</p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={confirmDelete} onChange={(event) => setConfirmDelete(event.target.checked)} />I want this account deleted</label>
        <button type="submit" disabled={pending === "delete"} className="min-h-12 w-fit rounded-full bg-danger px-5 text-sm font-semibold text-white">{pending === "delete" ? "Deleting…" : "Delete account"}</button>
      </form>
    </div>
  );
}

function SavedDocuments({ userId }: { userId: string }) {
  const [rows, setRows] = useState<{ kind: string; fileName: string; previewUrl: string; status: string }[]>([]);
  useEffect(() => {
    void loadDriverDocuments(userId).then(setRows);
  }, [userId]);
  if (rows.length === 0) return null;
  return (
    <div className="grid gap-3">
      <h3 className="text-base font-semibold">Documents</h3>
      <ul className="grid gap-3">
        {rows.map((row) => (
          <li key={`${row.kind}-${row.fileName}`} className={`rounded-2xl border px-4 py-3 ${row.status === "Requested" || row.status === "Rejected" ? "border-orange-300 bg-orange-50" : "border-border bg-background"}`}>
            <p className="text-sm font-semibold">{row.kind}</p>
            <p className="text-sm text-muted">{row.status === "Requested" ? "SettlingIN asked for this. Open Verification to upload it." : `${row.fileName || "No file yet"} · ${row.status}`}</p>
            {row.previewUrl && !row.fileName.toLowerCase().endsWith(".pdf") ? <img src={row.previewUrl} alt="" className="mt-2 h-28 w-full rounded-xl object-cover" /> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PageTitle({ title, lead, children }: { title: string; lead: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-6">
      <header>
        <h1 className="text-4xl font-semibold tracking-[-0.045em]">{title}</h1>
        <p className="mt-2 max-w-xl text-muted">{lead}</p>
      </header>
      {children}
    </div>
  );
}
