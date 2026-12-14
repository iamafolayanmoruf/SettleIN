"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { AccountProfile } from "@/lib/auth/types";
import { MyAccommodationRequests } from "@/components/accommodation/my-requests";
import { RequestHistory } from "@/components/requests/history";
import { MyServiceRequests } from "@/components/requests/mine";
import { MyCareer } from "@/components/recruitment/my-career";
import { SupportTickets } from "@/components/support/ticket-form";
import { DashboardGate } from "./gate";
import {
  AssistantView,
  BookingsView,
  CalendarView,
  ChecklistView,
  EarningsView,
  NotificationsView,
  PayoutsView,
  ProfileView,
  RequestsView,
  ReviewsView,
  ServicesView,
  SettingsView,
  VerificationView,
} from "./views";

const individualOnly = new Set(["bookings", "checklist", "services", "assistant", "accommodation", "career", "support"]);
const partnerOnly = new Set(["requests", "earnings", "calendar", "reviews", "verification", "payouts"]);

export function SectionScreen({ section }: { section: string }) {
  return (
    <DashboardGate>
      {(account) => <SectionBody section={section} account={account} />}
    </DashboardGate>
  );
}

function SectionBody({ section, account }: { section: string; account: AccountProfile }) {
  const router = useRouter();
  const partner = account.accountType === "partner";
  const blocked = (partner && individualOnly.has(section)) || (!partner && partnerOnly.has(section));

  useEffect(() => {
    if (blocked) router.replace("/dashboard");
  }, [blocked, router]);

  if (blocked) return null;

  switch (section) {
    case "bookings":
      return partner ? <BookingsView account={account} /> : (
        <div className="grid gap-10">
          <RequestHistory />
          <BookingsView account={account} />
        </div>
      );
    case "career":
      return <MyCareer email={account.email} />;
    case "accommodation":
      return (
        <div className="grid gap-6">
          <header>
            <h1 className="text-3xl font-semibold tracking-[-0.04em]">My accommodation requests</h1>
            <p className="mt-2 text-sm leading-6 text-muted">Each request shows the city, budget, and where it stands with our partners.</p>
          </header>
          <MyServiceRequests kind="accommodation" />
          <MyAccommodationRequests />
        </div>
      );
    case "checklist":
      return <ChecklistView account={account} />;
    case "services":
      return <ServicesView />;
    case "assistant":
      return <AssistantView account={account} />;
    case "support":
      return <SupportTickets account={account} />;
    case "notifications":
      return <NotificationsView account={account} />;
    case "profile":
      return <ProfileView account={account} />;
    case "settings":
      return <SettingsView account={account} />;
    case "requests":
      return <RequestsView account={account} />;
    case "earnings":
      return <EarningsView />;
    case "calendar":
      return <CalendarView />;
    case "reviews":
      return <ReviewsView />;
    case "verification":
      return <VerificationView account={account} />;
    case "payouts":
      return <PayoutsView />;
    default:
      return null;
  }
}
