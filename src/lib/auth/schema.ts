import { z } from "zod";
import { countries } from "./countries";

const isos = countries.map((country) => country.iso);

export const registerSchema = z
  .object({
    firstName: z.string().trim().min(1, "Enter your first name.").max(60, "Use 60 characters or fewer."),
    otherName: z.string().trim().max(60, "Use 60 characters or fewer."),
    lastName: z.string().trim().min(1, "Enter your last name.").max(60, "Use 60 characters or fewer."),
    email: z.string().trim().email("Enter a valid email address.").max(160),
    countryIso: z.string().refine((value) => isos.includes(value), "Choose a country code."),
    phone: z
      .string()
      .trim()
      .min(1, "Enter your phone number.")
      .refine((value) => value.replace(/\D/g, "").length >= 7, "Enter a phone number with at least 7 digits.")
      .refine((value) => value.replace(/\D/g, "").length <= 15, "That phone number is too long.")
      .refine((value) => /^[0-9\s()+-]+$/.test(value), "Use numbers only."),
    password: z.string().min(8, "Use at least 8 characters.").max(72, "Use 72 characters or fewer."),
    confirmPassword: z.string().min(1, "Confirm your password."),
    terms: z.boolean().refine((value) => value, "Agree to the Terms and Privacy Policy to continue."),
    marketing: z.boolean(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export const changeEmailSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(160),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type SignInInput = z.infer<typeof signInSchema>;

export function fieldErrors(error: z.ZodError) {
  const map: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !map[key]) map[key] = issue.message;
  }
  return map;
}

export function passwordStrength(password: string) {
  if (!password) return { score: 0, label: "" };
  if (password.length < 8) return { score: 1, label: "Weak" };
  let score = 1;
  if (password.length >= 12) score += 1;
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((pattern) => pattern.test(password)).length;
  if (classes >= 2) score += 1;
  if (classes >= 3) score += 1;
  const capped = Math.min(4, score);
  const label = ["", "Weak", "Fair", "Good", "Strong"][capped] ?? "Weak";
  return { score: capped, label };
}
