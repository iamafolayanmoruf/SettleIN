import { z } from "zod";
import { tidyPostcode } from "@/lib/accommodation/schema";
import { employmentTypes, experienceLevels, rightToWorkOptions } from "./options";

const postcodePattern = /^(?:[A-Z]{1,2}\d[A-Z\d]?|[A-Z]{1,2}\d[A-Z\d]? \d|[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2})$/;

export const recruitmentSearchSchema = z.object({
  city: z.string().trim().min(2, "Enter the city you want to work in.").max(80),
  area: z.string().trim().min(2, "Enter the area you want to work in.").max(120),
  postcode: z
    .string()
    .trim()
    .transform((value) => (value ? tidyPostcode(value) : ""))
    .refine((value) => value === "" || postcodePattern.test(value), "Enter a postcode such as E14 or M1 1AE, or leave it blank."),
  jobTypes: z
    .array(z.string().trim().min(2, "Write the type of work you intend to do.").max(80))
    .min(1, "Choose at least one type of work.")
    .refine((items) => items.every((item) => item !== "Other"), "Write the type of work you intend to do."),
  employmentTypes: z.array(z.enum(employmentTypes)).min(1, "Choose at least one employment type."),
  experience: z.enum(experienceLevels, { error: "Choose your experience level." }),
  rightToWork: z.enum(rightToWorkOptions, { error: "Say whether you can work in the UK." }),
});

export type RecruitmentSearchInput = z.infer<typeof recruitmentSearchSchema>;
