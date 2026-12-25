export const cvPricePence = 300;
export const cvPriceLabel = "£3.00";
export const cvMaxBytes = 10 * 1024 * 1024;

export const cvIndustries = [
  "Care",
  "Healthcare",
  "Education",
  "IT and software",
  "Engineering",
  "Construction",
  "Finance",
  "Retail",
  "Hospitality",
  "Logistics",
  "Administration",
  "Public sector",
  "Other",
] as const;

export const cvRequestStatuses = [
  { value: "payment_pending", label: "Payment Pending" },
  { value: "paid", label: "Paid" },
  { value: "under_review", label: "Under Review" },
  { value: "cv_being_prepared", label: "CV Being Prepared" },
  { value: "ready_for_download", label: "Ready for Download" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "chargeback_under_review", label: "Chargeback Under Review" },
] as const;

export const cvPaymentStatuses = [
  { value: "payment_pending", label: "Payment Pending" },
  { value: "processing", label: "Processing" },
  { value: "paid", label: "Paid" },
  { value: "failed", label: "Failed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "refunded", label: "Refunded" },
  { value: "partially_refunded", label: "Partially Refunded" },
  { value: "chargeback_under_review", label: "Chargeback Under Review" },
  { value: "chargeback_won", label: "Chargeback Won" },
  { value: "chargeback_lost", label: "Chargeback Lost" },
] as const;

export const cvRefundStatuses = [
  { value: "refund_requested", label: "Refund Requested" },
  { value: "under_review", label: "Under Review" },
  { value: "refund_approved", label: "Refund Approved" },
  { value: "refund_processed", label: "Refund Processed" },
  { value: "refund_declined", label: "Refund Declined" },
] as const;

export const cvSourceFormats = ["pdf", "doc", "docx", "rtf", "txt"] as const;
export const cvDeliveryFormats = ["docx", "pdf", "rtf"] as const;

export type CvRequestStatus = (typeof cvRequestStatuses)[number]["value"];
export type CvPaymentStatus = (typeof cvPaymentStatuses)[number]["value"];
export type CvRefundStatus = (typeof cvRefundStatuses)[number]["value"];

export type CvJob = {
  jobTitle: string;
  companyName: string;
  country: string;
  startDate: string;
  endDate: string;
  responsibilities: string;
  achievements: string;
};

export type CvQualification = {
  qualification: string;
  institution: string;
  country: string;
  graduationYear: string;
};

export type CvQuestionnaire = {
  roleDescription: string;
  personalProfile: string;
  jobs: CvJob[];
  education: CvQualification[];
  skills: string;
  certifications: string;
  languages: string;
  memberships: string;
  references: string;
};

export function cvStatusLabel(status: string) {
  return cvRequestStatuses.find((item) => item.value === status)?.label ?? status;
}

export function cvPaymentLabel(status: string) {
  return cvPaymentStatuses.find((item) => item.value === status)?.label ?? status;
}

export function cvRefundLabel(status: string) {
  return cvRefundStatuses.find((item) => item.value === status)?.label ?? status;
}

export function emptyJob(): CvJob {
  return { jobTitle: "", companyName: "", country: "", startDate: "", endDate: "", responsibilities: "", achievements: "" };
}

export function emptyQualification(): CvQualification {
  return { qualification: "", institution: "", country: "", graduationYear: "" };
}

export function fileFormat(name: string) {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return ext;
}

export function sourceFileAllowed(name: string, size: number) {
  return cvSourceFormats.includes(fileFormat(name) as (typeof cvSourceFormats)[number]) && size > 0 && size <= cvMaxBytes;
}

export function deliveryFileAllowed(name: string, size: number) {
  return cvDeliveryFormats.includes(fileFormat(name) as (typeof cvDeliveryFormats)[number]) && size > 0 && size <= cvMaxBytes;
}

export function refundEligible(status: string, paymentStatus: string) {
  return paymentStatus === "paid" && status === "paid";
}
