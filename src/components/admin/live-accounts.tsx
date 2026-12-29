"use client";

import { useEffect, useState } from "react";
import type { AccountSummary } from "@/lib/admin/accounts";
import { getSupabase } from "@/lib/supabase/browser";
import { AccountTable } from "./account-table";

export function LiveAccounts({
  kind,
  connected,
  accounts,
  assignRoles = false,
}: {
  kind: "user" | "partner";
  connected: boolean;
  accounts: AccountSummary[];
  assignRoles?: boolean;
}) {
  const [rows, setRows] = useState(accounts);
  const [label, setLabel] = useState<string | undefined>(connected ? undefined : "Loading accounts…");

  useEffect(() => {
    let stopped = false;
    async function load() {
      const supabase = getSupabase();
      if (!supabase) {
        if (!stopped) setLabel("Sign in with the admin email to load accounts.");
        return;
      }
      const { data, error } = await supabase.rpc("admin_account_directory");
      if (stopped) return;
      const list = asRows(data).map(fromDirectory);
      if (error || list.length === 0) {
        const { data: userData } = await supabase.auth.getUser();
        if (!userData.user) setLabel("Sign in with the admin email to load accounts.");
        else if (list.length === 0 && !error) setLabel(kind === "user" ? "No member accounts yet." : "No partner accounts yet.");
        return;
      }
      setRows(list);
      setLabel(undefined);
    }
    void load();
    const timer = window.setInterval(() => void load(), 4000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [kind]);

  const visible = kind === "partner" ? rows.filter((account) => account.accountType === "partner") : rows.filter((account) => account.accountType !== "partner");
  return <AccountTable kind={kind} connected={visible.length > 0 || !label} accounts={visible} statusLabel={label} assignRoles={assignRoles} />;
}

function asRows(data: unknown) {
  try {
    const parsed = typeof data === "string" ? JSON.parse(data) as unknown : data;
    return Array.isArray(parsed) ? parsed as Record<string, unknown>[] : [];
  } catch {
    return [];
  }
}

function text(row: Record<string, unknown>, key: string) {
  const value = row[key];
  return typeof value === "string" ? value : "";
}

function fromDirectory(row: Record<string, unknown>): AccountSummary {
  const name = [text(row, "first_name"), text(row, "other_name"), text(row, "last_name")].filter(Boolean).join(" ") || text(row, "email") || "Member";
  const status = text(row, "account_status");
  return {
    id: text(row, "id"),
    name,
    email: text(row, "email"),
    phone: text(row, "phone"),
    city: text(row, "city"),
    area: text(row, "area"),
    postcode: text(row, "postcode"),
    nationality: text(row, "nationality"),
    registeredAt: text(row, "created_at"),
    lastLogin: text(row, "last_sign_in_at"),
    emailVerified: Boolean(row.email_confirmed_at),
    status: status === "suspended" || status === "banned" ? status : "active",
    requests: 0,
    completed: 0,
    aiUses: 0,
    tickets: 0,
    referral: text(row, "referral_source"),
    accountType: text(row, "account_type") === "partner" ? "partner" : "individual",
    avatarUrl: text(row, "avatar_url"),
    logoUrl: text(row, "logo_url"),
    businessName: text(row, "business_name"),
    partnerRole: text(row, "partner_role"),
    verification: text(row, "verification_status") || "not_submitted",
    partnerVerified: row.partner_verified === true,
    partnerVerifiedAt: text(row, "partner_verified_at"),
    partnerVerifiedBy: text(row, "partner_verified_by"),
    memberVerified: row.member_verified === true,
    memberVerifiedAt: text(row, "member_verified_at"),
    memberVerifiedBy: text(row, "member_verified_by"),
    featured: row.featured === true,
    hidden: row.hidden_from_search === true,
    earningsPence: 0,
    adminRole: text(row, "admin_role"),
    adminStatus: text(row, "admin_status"),
  };
}
