"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { AccountProfile } from "@/lib/auth/types";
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

const individualOnly = new Set(["bookings", "checklist", "services", "assistant"]);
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
      return <BookingsView account={account} />;
    case "checklist":
      return <ChecklistView account={account} />;
    case "services":
      return <ServicesView />;
    case "assistant":
      return <AssistantView />;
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
