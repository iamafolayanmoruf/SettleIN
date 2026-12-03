import { z } from "zod";
import { accommodationTypes, budgets, furnishedOptions, occupantOptions, stayLengths } from "./options";

function todayInLondon() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

const outwardPattern = /^[A-Z]{1,2}\d[A-Z\d]?$/;

export function tidyPostcode(value: string) {
  const compact = value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (outwardPattern.test(compact)) return compact;
  const full = compact.match(/^(.*)(\d[A-Z]{2})$/);
  if (full && outwardPattern.test(full[1])) return `${full[1]} ${full[2]}`;
  const sector = compact.match(/^(.*)(\d)$/);
  if (sector && outwardPattern.test(sector[1])) return `${sector[1]} ${sector[2]}`;
  return compact;
}

const postcodePattern = /^(?:[A-Z]{1,2}\d[A-Z\d]?|[A-Z]{1,2}\d[A-Z\d]? \d|[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2})$/;

export const accommodationSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name."),
    email: z.string().trim().email("Enter a valid email address."),
    phone: z.string().trim().min(6, "Enter a phone number."),
    city: z.string().trim().min(2, "Enter the city you want.").max(80),
    area: z.string().trim().min(2, "Enter the area you want.").max(120),
    postcodeDistrict: z.string().trim().transform(tidyPostcode).refine((value) => postcodePattern.test(value), "Enter a postcode or district, such as E14 or M1 1AE."),
    accommodationType: z.enum(accommodationTypes, { error: "Choose an accommodation type." }),
    budget: z.enum(budgets, { error: "Choose a monthly budget." }),
    moveInDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a move-in date."),
    stayLength: z.enum(stayLengths, { error: "Choose how long you want to stay." }),
    occupants: z.enum(occupantOptions, { error: "Choose how many people will live there." }),
    furnished: z.enum(furnishedOptions, { error: "Choose a furnished preference." }),
    billsIncluded: z.boolean(),
    student: z.boolean(),
    university: z.string().trim().max(120),
    pets: z.enum(["yes", "no"], { error: "Say whether you need a pet-friendly home." }),
    parking: z.enum(["yes", "no"], { error: "Say whether you need parking." }),
    roommate: z.enum(["yes", "no"], { error: "Say whether you want a roommate." }),
    notes: z.string().trim().max(1000),
  })
  .superRefine((value, context) => {
    if (value.moveInDate < todayInLondon()) {
      context.addIssue({ code: "custom", path: ["moveInDate"], message: "Choose today or a later move-in date." });
    }
    if (value.student && value.university.length < 2) {
      context.addIssue({ code: "custom", path: ["university"], message: "Enter your university name." });
    }
  });

export type AccommodationInput = z.infer<typeof accommodationSchema>;
