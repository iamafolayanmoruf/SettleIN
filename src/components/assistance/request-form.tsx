"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { FieldLabel, textFieldClass } from "@/components/auth/fields";
import { Button } from "@/components/ui/button";
import { currentAccount } from "@/lib/auth/client";

const tasks = ["A property viewing", "Registering for services", "A first-week errand", "A school or GP appointment", "Something else"];

type RequestItem = { id: string; city: string; task: string; date: string; notes: string; createdAt: string; adminReply?: string };

export function AssistanceRequestForm() {
  const [city, setCity] = useState("");
  const [task, setTask] = useState(tasks[0]);
  const [date, setDate] = useState("");
  const [priority, setPriority] = useState("Normal");
  const [contact, setContact] = useState("Email");
  const [notes, setNotes] = useState("");
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    void currentAccount().then(() => {
      void fetch("/api/assistance/requests")
        .then((response) => (response.ok ? response.json() : { requests: [] }))
        .then((body: { requests?: RequestItem[] }) => setRequests(body.requests ?? []));
    });
  }, []);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    setMessage("");
    const response = await fetch("/api/assistance/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ city, task, date, notes, priority, contact }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string; request?: RequestItem } | null;
    setPending(false);
    if (!response.ok || !body?.request) {
      setError(body?.message ?? "We could not save that request.");
      return;
    }
    setRequests((current) => [body.request as RequestItem, ...current]);
    setCity("");
    setDate("");
    setNotes("");
    setMessage("Request received. Support will use this to arrange a personal assistant.");
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-8 px-5 py-12 md:px-8">
      <form onSubmit={onSubmit} className="grid gap-5 rounded-[1.75rem] border border-border bg-surface p-6 sm:p-8">
        <div>
          <FieldLabel htmlFor="assistance-city">City</FieldLabel>
          <input id="assistance-city" value={city} onChange={(event) => setCity(event.target.value)} className={textFieldClass("idle")} required minLength={2} />
        </div>
        <div>
          <FieldLabel htmlFor="assistance-task">What do you need?</FieldLabel>
          <select id="assistance-task" value={task} onChange={(event) => setTask(event.target.value)} className={textFieldClass("idle")}>
            {tasks.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </div>
        <div>
          <FieldLabel htmlFor="assistance-date">Preferred date</FieldLabel>
          <input id="assistance-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} className={textFieldClass("idle")} />
        </div>
        <div>
          <FieldLabel htmlFor="assistance-priority">Priority</FieldLabel>
          <select id="assistance-priority" value={priority} onChange={(event) => setPriority(event.target.value)} className={textFieldClass("idle")}>
            {["Normal", "High", "Urgent"].map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
        <div>
          <FieldLabel htmlFor="assistance-contact">Preferred contact</FieldLabel>
          <select id="assistance-contact" value={contact} onChange={(event) => setContact(event.target.value)} className={textFieldClass("idle")}>
            {["Email", "Phone", "Chat"].map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
        <div>
          <FieldLabel htmlFor="assistance-notes">Task description</FieldLabel>
          <textarea id="assistance-notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={4} className={`${textFieldClass("idle")} py-3`} />
        </div>
        {error ? <p className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p> : null}
        {message ? <p className="rounded-2xl bg-primary/10 px-4 py-3 text-sm text-primary">{message}</p> : null}
        <Button type="submit" disabled={pending || city.trim().length < 2}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          {pending ? "Sending" : "Request an assistant"}
        </Button>
      </form>
      {requests.length ? (
        <section>
          <h2 className="text-xl font-semibold">Your requests</h2>
          <ul className="mt-4 grid gap-3">
            {requests.map((item) => (
              <li key={item.id} className="rounded-2xl border border-border bg-surface px-4 py-3 text-sm">
                <p className="font-semibold">{item.task}</p>
                <p className="mt-1 text-muted">{item.city}{item.date ? ` · ${item.date}` : ""}</p>
                {item.adminReply ? <p className="mt-2 text-sm leading-6">SettlingIN replied: {item.adminReply}</p> : <p className="mt-2 text-muted">Waiting for a reply.</p>}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
