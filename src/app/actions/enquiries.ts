"use server";

import { z } from "zod";

const email = z.string().trim().email().max(160);

const contactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email,
  topic: z.string().trim().min(2).max(40),
  message: z.string().trim().min(12).max(2000),
  companyWebsite: z.string().max(200).optional(),
});

const partnerSchema = contactSchema.extend({
  role: z.string().trim().min(2).max(60),
  city: z.string().trim().min(2).max(80),
  allowed: z.literal("yes"),
});

const startSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email,
  reason: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(80),
  companyWebsite: z.string().max(200).optional(),
});

const listSchema = z.object({
  email,
  companyWebsite: z.string().max(200).optional(),
});

export type FormResult = { ok: true; message: string } | { ok: false; message: string };

function honeypot(value: string | undefined): boolean {
  return Boolean(value && value.trim().length > 0);
}

export async function submitContact(input: unknown): Promise<FormResult> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Check the highlighted fields and try again." };
  if (honeypot(parsed.data.companyWebsite)) return { ok: true, message: "Thanks. Your message is noted." };
  return {
    ok: true,
    message: "Thanks. Your message is validated. Email hello@settlein.uk as well so it reaches the team while inbox delivery is being connected.",
  };
}

export async function submitPartner(input: unknown): Promise<FormResult> {
  const parsed = partnerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Add your details, city and confirmation, then try again." };
  if (honeypot(parsed.data.companyWebsite)) return { ok: true, message: "Thanks. Your partner request is noted." };
  return {
    ok: true,
    message: "Thanks. Your partner request is validated. We review profiles before anyone goes live. Email partners@settlein.uk if you need a person sooner.",
  };
}

export async function submitStart(input: unknown): Promise<FormResult> {
  const parsed = startSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Tell us your name, email, city and reason for coming." };
  if (honeypot(parsed.data.companyWebsite)) return { ok: true, message: "You are on the list." };
  return {
    ok: true,
    message: `Thanks, ${parsed.data.name.split(" ")[0]}. Accounts are not open yet. The steps below are the ${parsed.data.city} plan you will get.`,
  };
}

export async function submitNewsletter(input: unknown): Promise<FormResult> {
  const parsed = listSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Enter a valid email address." };
  if (honeypot(parsed.data.companyWebsite)) return { ok: true, message: "You are subscribed." };
  return {
    ok: true,
    message: "Thanks. That email looks good. The list starts sending when the newsletter inbox is connected.",
  };
}
