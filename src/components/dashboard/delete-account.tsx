"use client";

import { useState } from "react";
import { deleteAccount } from "@/lib/auth/client";

export function DeleteAccountForm() {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function removeAccount(event: React.FormEvent) {
    event.preventDefault();
    if (!confirmDelete) {
      setMessage("Tick the box to confirm you want this account deleted.");
      return;
    }
    setPending(true);
    setMessage("");
    const result = await deleteAccount();
    if (!result.ok) {
      setPending(false);
      setMessage(result.message);
      return;
    }
    window.location.assign("/login?deleted=1");
  }

  return (
    <form onSubmit={removeAccount} className="grid gap-3 rounded-[1.75rem] border border-danger/40 bg-surface p-6">
      <h2 className="text-lg font-semibold">Delete account</h2>
      <p className="text-sm leading-6 text-muted">This removes the login, the profile, documents, bookings, requests, and messages. You will not be able to sign in with this email again.</p>
      {message ? <p role="status" className="text-sm font-semibold text-danger">{message}</p> : null}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={confirmDelete} onChange={(event) => setConfirmDelete(event.target.checked)} />
        I want this account deleted
      </label>
      <button type="submit" disabled={pending} className="min-h-12 w-fit rounded-full bg-danger px-5 text-sm font-semibold text-white">
        {pending ? "Deleting…" : "Delete account"}
      </button>
    </form>
  );
}
