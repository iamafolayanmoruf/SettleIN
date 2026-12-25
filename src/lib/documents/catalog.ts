export const documentPricePence = 999;
export const documentPriceLabel = "£9.99";
export const documentMaxBytes = 25 * 1024 * 1024;

export const documentServiceTypes = [
  { value: "translate", label: "Translate my document" },
  { value: "explain", label: "Explain my document in simple English" },
  { value: "translate_explain", label: "Translate and explain my document" },
  { value: "review", label: "Review my document and provide professional feedback" },
  { value: "other", label: "Other (please specify)" },
] as const;

export const documentTypes = [
  "Passport",
  "Birth Certificate",
  "Marriage Certificate",
  "Academic Certificate",
  "University Transcript",
  "Employment Letter",
  "Reference Letter",
  "Payslip",
  "Bank Statement",
  "Visa Document",
  "Home Office Letter",
  "NHS Letter",
  "Driving Licence",
  "Police Certificate",
  "Utility Bill",
  "Tenancy Agreement",
  "Legal Document",
  "Business Document",
  "Other",
] as const;

export const documentLanguages = [
  "English",
  "French",
  "Spanish",
  "Arabic",
  "Portuguese",
  "Chinese",
  "Hindi",
  "Urdu",
  "Yoruba",
  "Igbo",
  "Hausa",
  "Swahili",
  "Italian",
  "German",
  "Turkish",
  "Bengali",
  "Polish",
  "Romanian",
  "Russian",
  "Other",
] as const;

export const documentRequestStatuses = [
  { value: "payment_pending", label: "Payment Pending" },
  { value: "paid", label: "Paid" },
  { value: "assigned", label: "Assigned" },
  { value: "under_review", label: "Under Review" },
  { value: "translation_in_progress", label: "Translation in Progress" },
  { value: "explanation_in_progress", label: "Explanation in Progress" },
  { value: "awaiting_quality_review", label: "Awaiting Quality Review" },
  { value: "completed", label: "Completed" },
  { value: "delivered", label: "Delivered" },
] as const;

export type DocumentServiceType = (typeof documentServiceTypes)[number]["value"];
export type DocumentRequestStatus = (typeof documentRequestStatuses)[number]["value"];

export function documentStatusLabel(status: string) {
  return documentRequestStatuses.find((item) => item.value === status)?.label ?? status.replaceAll("_", " ");
}

export function documentServiceLabel(value: string) {
  return documentServiceTypes.find((item) => item.value === value)?.label ?? value;
}

export function needsLanguages(serviceType: string) {
  return serviceType === "translate" || serviceType === "translate_explain";
}

export function filesReady(status: string) {
  return status === "completed" || status === "delivered";
}

export function sourceFileAllowed(name: string, size: number) {
  return size > 0 && size <= documentMaxBytes && /\.(pdf|docx?|jpe?g|png)$/i.test(name);
}

export function deliveryFileAllowed(name: string, size: number) {
  return size > 0 && size <= documentMaxBytes && /\.(pdf|docx|txt)$/i.test(name);
}

export function fileFormat(name: string) {
  return name.split(".").pop()?.toLowerCase() || "file";
}

export function safeFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
}
