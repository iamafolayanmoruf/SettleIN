"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { submitContact, submitNewsletter, submitPartner, submitStart } from "@/app/actions/enquiries";
import { Button } from "@/components/ui/button";

const field =
  "min-h-12 w-full rounded-2xl border border-border bg-background px-4 text-base text-foreground outline-none";

function Status({ message, ok }: { message: string; ok: boolean }) {
  return (
    <p role="status" className={ok ? "text-sm text-accent" : "text-sm text-danger"}>
      {message}
    </p>
  );
}

function Honey({ register }: { register: (name: "companyWebsite") => object }) {
  return (
    <input
      tabIndex={-1}
      autoComplete="off"
      aria-hidden="true"
      className="hidden"
      {...register("companyWebsite")}
    />
  );
}

export function NewsletterForm({ compact = false }: { compact?: boolean }) {
  const [message, setMessage] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [pending, setPending] = useState(false);
  const form = useForm<{ email: string; companyWebsite?: string }>({ defaultValues: { email: "" } });

  return (
    <form
      className={compact ? "grid gap-3" : "rounded-[1.5rem] border border-border bg-background p-5 md:p-6"}
      onSubmit={form.handleSubmit(async (values) => {
        setPending(true);
        const result = await submitNewsletter(values);
        setOk(result.ok);
        setMessage(result.message);
        setPending(false);
        if (result.ok) form.reset();
      })}
    >
      {compact ? null : (
        <>
          <h2 className="text-2xl font-semibold tracking-tight">Stay updated</h2>
          <p className="mt-2 text-sm text-muted">Guides worth reading. No weekly noise.</p>
        </>
      )}
      <div className={compact ? "flex flex-col gap-3 sm:flex-row" : "mt-4 flex flex-col gap-3 sm:flex-row"}>
        <label className="sr-only" htmlFor={compact ? "footer-email" : "band-email"}>
          Email address
        </label>
        <input
          id={compact ? "footer-email" : "band-email"}
          type="email"
          required
          placeholder="you@email.com"
          className={field}
          {...form.register("email")}
        />
        <Honey register={form.register} />
        <Button type="submit" disabled={pending} className="shrink-0">
          {pending ? "Subscribing…" : "Subscribe"}
        </Button>
      </div>
      {message ? <Status message={message} ok={ok} /> : null}
    </form>
  );
}

export function ContactForm() {
  const [message, setMessage] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [pending, setPending] = useState(false);
  const form = useForm({
    defaultValues: { name: "", email: "", topic: "Newcomer", message: "", companyWebsite: "" },
  });

  return (
    <form
      className="grid gap-4"
      onSubmit={form.handleSubmit(async (values) => {
        setPending(true);
        const result = await submitContact(values);
        setOk(result.ok);
        setMessage(result.message);
        setPending(false);
      })}
    >
      <label className="grid gap-2 text-sm font-medium">
        Name
        <input className={field} required {...form.register("name")} />
      </label>
      <label className="grid gap-2 text-sm font-medium">
        Email
        <input type="email" className={field} required {...form.register("email")} />
      </label>
      <label className="grid gap-2 text-sm font-medium">
        Topic
        <select className={field} {...form.register("topic")}>
          {["Newcomer", "Partner", "Press", "Support", "Other"].map((topic) => (
            <option key={topic}>{topic}</option>
          ))}
        </select>
      </label>
      <label className="grid gap-2 text-sm font-medium">
        Message
        <textarea className={`${field} min-h-32 py-3`} required {...form.register("message")} />
      </label>
      <Honey register={form.register} />
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send message"}
      </Button>
      {message ? <Status message={message} ok={ok} /> : null}
    </form>
  );
}

export function PartnerForm() {
  const [message, setMessage] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [pending, setPending] = useState(false);
  const form = useForm({
    defaultValues: {
      name: "",
      email: "",
      topic: "Partnership",
      message: "I would like to offer services on SettleIn.",
      role: "Drivers",
      city: "",
      allowed: "",
      companyWebsite: "",
    },
  });

  return (
    <form
      className="grid gap-4 rounded-[1.75rem] border border-border bg-card p-6"
      onSubmit={form.handleSubmit(async (values) => {
        setPending(true);
        const result = await submitPartner({ ...values, allowed: values.allowed === "yes" ? "yes" : "" });
        setOk(result.ok);
        setMessage(result.message);
        setPending(false);
      })}
    >
      <h2 className="text-2xl font-semibold tracking-tight">Partner registration</h2>
      <label className="grid gap-2 text-sm font-medium">
        Full name
        <input className={field} required {...form.register("name")} />
      </label>
      <label className="grid gap-2 text-sm font-medium">
        Email
        <input type="email" className={field} required {...form.register("email")} />
      </label>
      <label className="grid gap-2 text-sm font-medium">
        Role
        <select className={field} {...form.register("role")}>
          {["Drivers", "Personal assistants", "Recruiters", "Tutors", "Lawyers", "Accountants", "Cleaners", "Movers"].map(
            (role) => (
              <option key={role}>{role}</option>
            ),
          )}
        </select>
      </label>
      <label className="grid gap-2 text-sm font-medium">
        City
        <input className={field} required placeholder="Manchester" {...form.register("city")} />
      </label>
      <label className="grid gap-2 text-sm font-medium">
        How you can help newcomers
        <textarea className={`${field} min-h-28 py-3`} required {...form.register("message")} />
      </label>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" value="yes" className="mt-1" {...form.register("allowed")} />
        I am legally allowed to offer this service in the UK.
      </label>
      <Honey register={form.register} />
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Join our network"}
      </Button>
      {message ? <Status message={message} ok={ok} /> : null}
    </form>
  );
}

export function StartForm() {
  const [message, setMessage] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [pending, setPending] = useState(false);
  const form = useForm({
    defaultValues: { name: "", email: "", reason: "Skilled work", city: "", companyWebsite: "" },
  });

  return (
    <form
      className="grid gap-4 rounded-[1.75rem] border border-border bg-card p-6 shadow-[0_24px_60px_-36px_rgba(37,99,235,0.45)]"
      onSubmit={form.handleSubmit(async (values) => {
        setPending(true);
        const result = await submitStart(values);
        setOk(result.ok);
        setMessage(result.message);
        setPending(false);
      })}
    >
      <label className="grid gap-2 text-sm font-medium">
        Name
        <input className={field} required autoComplete="name" {...form.register("name")} />
      </label>
      <label className="grid gap-2 text-sm font-medium">
        Email
        <input type="email" required autoComplete="email" className={field} {...form.register("email")} />
      </label>
      <label className="grid gap-2 text-sm font-medium">
        Why are you coming?
        <select className={field} {...form.register("reason")}>
          {["Study", "Skilled work", "Healthcare work", "Family", "Graduate visa", "Tourism", "Starting a business"].map(
            (reason) => (
              <option key={reason}>{reason}</option>
            ),
          )}
        </select>
      </label>
      <label className="grid gap-2 text-sm font-medium">
        City
        <input className={field} required placeholder="Leeds" {...form.register("city")} />
      </label>
      <Honey register={form.register} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Build my plan"}
      </Button>
      {message ? <Status message={message} ok={ok} /> : null}
      {ok ? (
        <ol className="grid gap-2 text-sm text-muted">
          <li>1. Create your account when the app opens.</li>
          <li>2. We already know why you are coming.</li>
          <li>3. Your first plan covers the flight, the first week and the first month.</li>
        </ol>
      ) : null}
    </form>
  );
}

export function LoginNotice() {
  const [message, setMessage] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [pending, setPending] = useState(false);
  const form = useForm<{ email: string; companyWebsite?: string }>({ defaultValues: { email: "" } });

  return (
    <form
      className="grid gap-4"
      onSubmit={form.handleSubmit(async (values) => {
        setPending(true);
        const result = await submitNewsletter(values);
        setOk(result.ok);
        setMessage(
          result.ok
            ? "Sign-in opens with the app. This page checked your email and does not create a password."
            : result.message,
        );
        setPending(false);
      })}
    >
      <label className="grid gap-2 text-sm font-medium">
        Email
        <input type="email" required className={field} autoComplete="email" {...form.register("email")} />
      </label>
      <p className="text-sm text-muted">Password sign-in arrives with the app. We will not ask you to invent one on this page.</p>
      <Honey register={form.register} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Email me when I can log in"}
      </Button>
      {message ? <Status message={message} ok={ok} /> : null}
    </form>
  );
}
