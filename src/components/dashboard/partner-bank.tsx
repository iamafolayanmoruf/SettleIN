"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";

type Bank = {
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  sortCode: string;
};

const empty: Bank = { bankName: "", accountHolder: "", accountNumber: "", sortCode: "" };
const field = "min-h-12 w-full rounded-2xl border border-border bg-background px-4 text-sm";

function sortLabel(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length === 6 ? `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}` : digits;
}

export function PartnerBankForm({ accountId }: { accountId: string }) {
  const [bank, setBank] = useState<Bank>(empty);
  const [saved, setSaved] = useState<Bank | null>(null);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    void supabase.rpc("read_partner_bank", { account: accountId }).then(({ data }) => {
      if (!data || typeof data !== "object") return;
      const row = data as Partial<Bank>;
      const next = {
        bankName: row.bankName || "",
        accountHolder: row.accountHolder || "",
        accountNumber: row.accountNumber || "",
        sortCode: row.sortCode || "",
      };
      setBank(next);
      if (next.accountNumber && next.sortCode) setSaved(next);
    });
  }, [accountId]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const supabase = getSupabase();
    if (!supabase) {
      setMessage("Sign in again to save bank details.");
      return;
    }
    if (!bank.accountHolder.trim() || !bank.bankName.trim()) {
      setMessage("Enter the account name and the bank name.");
      return;
    }
    if (!/^\d{6}$/.test(bank.sortCode) || !/^\d{8}$/.test(bank.accountNumber)) {
      setMessage("Enter a 6-digit sort code and an 8-digit account number.");
      return;
    }
    setPending(true);
    setMessage("");
    const result = await supabase.rpc("save_partner_bank", {
      bank_name: bank.bankName.trim(),
      holder: bank.accountHolder.trim(),
      account_number: bank.accountNumber,
      sort_code: bank.sortCode,
    });
    setPending(false);
    if (result.error) {
      setMessage(result.error.message);
      return;
    }
    setSaved(bank);
    setMessage("Bank details saved. Friday payouts will be sent to this account.");
  }

  return (
    <form onSubmit={(event) => void save(event)} className="rounded-[1.75rem] border border-border bg-surface p-6">
      <h2 className="text-xl font-semibold">Bank details for payout</h2>
      <p className="mt-2 text-sm leading-6 text-muted">SettlingIN pays available funds to this account every Friday. The details are encrypted.</p>
      {saved ? <p className="mt-3 text-sm font-semibold">{saved.bankName} · {saved.accountHolder} · account ending {saved.accountNumber.slice(-4)} · {sortLabel(saved.sortCode)}</p> : <p className="mt-3 text-sm text-muted">No bank account is saved yet.</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium">Account name<input className={field} value={bank.accountHolder} autoComplete="name" onChange={(event) => setBank({ ...bank, accountHolder: event.target.value })} /></label>
        <label className="grid gap-1 text-sm font-medium">Bank name<input className={field} value={bank.bankName} onChange={(event) => setBank({ ...bank, bankName: event.target.value })} /></label>
        <label className="grid gap-1 text-sm font-medium">Sort code<input className={field} inputMode="numeric" value={bank.sortCode} onChange={(event) => setBank({ ...bank, sortCode: event.target.value.replace(/\D/g, "").slice(0, 6) })} /></label>
        <label className="grid gap-1 text-sm font-medium">Account number<input className={field} inputMode="numeric" value={bank.accountNumber} onChange={(event) => setBank({ ...bank, accountNumber: event.target.value.replace(/\D/g, "").slice(0, 8) })} /></label>
      </div>
      {message ? <p className="mt-3 text-sm font-semibold">{message}</p> : null}
      <button type="submit" disabled={pending} className="mt-4 min-h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60">{pending ? "Saving…" : saved ? "Update bank details" : "Save bank details"}</button>
    </form>
  );
}
