"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { FieldLabel, textFieldClass } from "@/components/auth/fields";
import { Button } from "@/components/ui/button";
import { currentAccount } from "@/lib/auth/client";
import type { LocalService } from "@/lib/requests/local-services";

type RequestItem = { id: string; summary: string; createdAt: string; adminReply?: string; status?: string };

export function LocalServiceForm({ service }: { service: LocalService }) {
  const [values, setValues] = useState<Record<string, string>>(() => initialValues(service));
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    void currentAccount().then(() => {
      void fetch(`/api/local-services/requests?service=${service.slug}`)
        .then((response) => (response.ok ? response.json() : { requests: [] }))
        .then((body: { requests?: RequestItem[] }) => setRequests(body.requests ?? []));
    });
  }, [service.slug]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    setMessage("");
    const response = await fetch("/api/local-services/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ service: service.slug, fields: values }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string; request?: RequestItem } | null;
    setPending(false);
    if (!response.ok || !body?.request) {
      setError(body?.message ?? "We could not save that request.");
      return;
    }
    setRequests((current) => [body.request as RequestItem, ...current]);
    setValues(initialValues(service));
    setMessage(service.received);
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-8 px-5 py-12 md:px-8">
      <form onSubmit={onSubmit} className="grid gap-5 rounded-[1.75rem] border border-border bg-surface p-6 sm:p-8">
        {service.fields.map((field) => {
          const id = `${service.slug}-${field.key}`;
          return (
            <div key={field.key}>
              <FieldLabel htmlFor={id}>{field.label}</FieldLabel>
              {field.type === "select" ? (
                <select id={id} value={values[field.key] ?? ""} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))} className={textFieldClass("idle")} required={field.required}>
                  {"options" in field ? field.options.map((option) => <option key={option}>{option}</option>) : null}
                </select>
              ) : field.type === "textarea" ? (
                <textarea id={id} value={values[field.key] ?? ""} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))} rows={4} className={`${textFieldClass("idle")} py-3`} required={field.required} />
              ) : (
                <input id={id} type={field.type} value={values[field.key] ?? ""} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))} className={textFieldClass("idle")} required={field.required} minLength={field.type === "text" ? 2 : undefined} />
              )}
            </div>
          );
        })}
        {error ? <p className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p> : null}
        {message ? <p className="rounded-2xl bg-primary/10 px-4 py-3 text-sm text-primary">{message}</p> : null}
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          {pending ? "Sending" : service.submitLabel}
        </Button>
      </form>
      {requests.length ? (
        <section>
          <h2 className="text-xl font-semibold">Your requests</h2>
          <ul className="mt-4 grid gap-3">
            {requests.map((item) => (
              <li key={item.id} className="rounded-2xl border border-border bg-surface px-4 py-3 text-sm">
                <p className="font-semibold">{item.summary}</p>
                {item.adminReply ? <p className="mt-2 text-sm leading-6">SettlingIN replied: {item.adminReply}</p> : <p className="mt-2 text-muted">Waiting for a reply.</p>}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function initialValues(service: LocalService) {
  const values: Record<string, string> = {};
  for (const field of service.fields) {
    values[field.key] = field.type === "select" && "options" in field ? field.options[0] : field.key === "toLanguage" ? "English" : "";
  }
  return values;
}
