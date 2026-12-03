"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { accommodationTypes, budgets, requestStatuses, statusLabels } from "@/lib/accommodation/options";
import { partnersFor } from "@/lib/accommodation/partners";
import type { AccommodationPartner, AccommodationRequest, RequestStatus } from "@/lib/accommodation/types";
import { Button } from "@/components/ui/button";

const field = "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm";

export function AdminAccommodationRequests() {
  const client = useQueryClient();
  const [key, setKey] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [notice, setNotice] = useState("");
  const [city, setCity] = useState("");
  const [budget, setBudget] = useState("");
  const [type, setType] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/pickup/admin/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: "" }) }).then((response) => {
      if (response.ok) setUnlocked(true);
    });
  }, []);

  const requestsQuery = useQuery({
    queryKey: ["admin-accommodation"],
    enabled: unlocked,
    queryFn: async () => {
      const response = await fetch("/api/accommodation/admin/requests");
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Requests are locked.");
      return body as { requests: AccommodationRequest[]; partners: AccommodationPartner[] };
    },
  });

  const save = useMutation({
    mutationFn: async (input: { id: string; status: RequestStatus; partnerId: string; partnerName: string; internalNotes: string }) => {
      const response = await fetch("/api/accommodation/admin/requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Could not update the request.");
      return body.request as AccommodationRequest;
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["admin-accommodation"] });
      setNotice("Request updated.");
    },
    onError: (error: Error) => setNotice(error.message),
  });

  async function unlock(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/pickup/admin/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key }),
    });
    if (!response.ok) {
      setNotice("That key did not open the accommodation desk.");
      return;
    }
    setUnlocked(true);
    setNotice("");
  }

  const data = requestsQuery.data;
  const requests = data?.requests ?? [];
  const filtered = useMemo(
    () => (data?.requests ?? []).filter((request) => (!city || request.city.toLowerCase().includes(city.trim().toLowerCase())) && (!budget || request.budget === budget) && (!type || request.accommodationType === type)),
    [data, city, budget, type],
  );
  const selected = requests.find((request) => request.id === selectedId) ?? filtered[0] ?? null;

  if (!unlocked) {
    return (
      <form onSubmit={unlock} className="mx-auto grid max-w-md gap-4 px-5 py-16">
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Accommodation desk</h1>
        <p className="text-sm leading-6 text-muted">Enter the admin key to review accommodation requests.</p>
        <input className={field} type="password" value={key} onChange={(event) => setKey(event.target.value)} aria-label="Admin key" />
        {notice ? <p className="text-sm text-danger">{notice}</p> : null}
        <Button type="submit">Open desk</Button>
      </form>
    );
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-5 py-10">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Accommodation requests</h1>
        <p className="mt-2 text-sm text-muted">{filtered.length} shown of {requests.length}</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-3">
        <input className={field} value={city} onChange={(event) => setCity(event.target.value)} aria-label="Filter by city" placeholder="Any city" />
        <select className={field} value={budget} onChange={(event) => setBudget(event.target.value)} aria-label="Filter by budget">
          <option value="">All budgets</option>
          {budgets.map((item) => <option key={item}>{item}</option>)}
        </select>
        <select className={field} value={type} onChange={(event) => setType(event.target.value)} aria-label="Filter by accommodation type">
          <option value="">All types</option>
          {accommodationTypes.map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>
      {notice ? <p className="text-sm font-medium">{notice}</p> : null}
      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <ul className="grid gap-2">
          {filtered.map((request) => (
            <li key={request.id}>
              <button type="button" onClick={() => setSelectedId(request.id)} className={`w-full rounded-2xl border p-4 text-left ${selected?.id === request.id ? "border-primary bg-lavender" : "border-border bg-surface"}`}>
                <p className="text-sm font-semibold">{request.id} · {request.fullName}</p>
                <p className="mt-1 text-sm text-muted">{request.city} · {request.accommodationType} · {request.budget}</p>
                <p className="mt-1 text-xs font-semibold text-primary">{statusLabels[request.status]}</p>
              </button>
            </li>
          ))}
          {filtered.length === 0 ? <li className="rounded-2xl border border-border bg-surface p-5 text-sm text-muted">No requests match those filters.</li> : null}
        </ul>
        {selected ? <RequestEditor key={selected.id} request={selected} pending={save.isPending} onSave={(input) => save.mutate(input)} /> : null}
      </div>
    </div>
  );
}

function RequestEditor({ request, pending, onSave }: { request: AccommodationRequest; pending: boolean; onSave: (input: { id: string; status: RequestStatus; partnerId: string; partnerName: string; internalNotes: string }) => void }) {
  const [status, setStatus] = useState<RequestStatus>(request.status);
  const [partnerId, setPartnerId] = useState(request.partnerId);
  const [notes, setNotes] = useState(request.internalNotes);
  const matches = partnersFor(request);
  const partner = matches.find((item) => item.id === partnerId);

  return (
    <form
      className="grid gap-3 self-start rounded-[1.5rem] border border-border bg-surface p-5"
      onSubmit={(event) => {
        event.preventDefault();
        onSave({ id: request.id, status, partnerId, partnerName: partner?.name ?? "", internalNotes: notes });
      }}
    >
      <h2 className="text-lg font-semibold">{request.fullName}</h2>
      <p className="text-sm leading-6 text-muted">{request.email} · {request.phone}</p>
      <p className="text-sm leading-6">{request.city}{request.area ? `, ${request.area}` : ""}{request.postcodeDistrict ? ` ${request.postcodeDistrict}` : ""} · {request.accommodationType} · {request.occupants} occupant{request.occupants === "1" ? "" : "s"} · {request.furnished}</p>
      <p className="text-sm text-muted">Move-in {request.moveInDate} · {request.stayLength} · Pets {request.pets} · Parking {request.parking} · Roommate {request.roommate === "yes" ? "yes" : "no"}{request.student ? ` · ${request.university}` : ""}</p>
      {request.notes ? <p className="rounded-2xl bg-card px-3 py-2 text-sm">{request.notes}</p> : null}
      <a className="text-sm font-semibold text-primary" href={`mailto:${request.email}?subject=${encodeURIComponent(`Your SettlingIN home search ${request.id}`)}`}>Contact the customer</a>
      <label className="grid gap-1 text-sm font-medium">Status
        <select className={field} value={status} onChange={(event) => setStatus(event.target.value as RequestStatus)}>
          {requestStatuses.map((item) => <option key={item} value={item}>{statusLabels[item]}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-medium">Assign a partner
        <select className={field} value={partnerId} onChange={(event) => setPartnerId(event.target.value)}>
          <option value="">Unassigned</option>
          {matches.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-medium">Internal notes
        <textarea className={field} rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </label>
      <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save request"}</Button>
    </form>
  );
}
