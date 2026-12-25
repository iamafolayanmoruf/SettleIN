export const paymentStatuses = [
  { value: "payment_pending", label: "Payment Pending" },
  { value: "payment_processing", label: "Payment Processing" },
  { value: "paid", label: "Paid" },
  { value: "failed", label: "Failed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "expired", label: "Expired" },
  { value: "refunded", label: "Refunded" },
  { value: "partially_refunded", label: "Partially Refunded" },
  { value: "chargeback_under_review", label: "Chargeback Under Review" },
  { value: "chargeback_won", label: "Chargeback Won" },
  { value: "chargeback_lost", label: "Chargeback Lost" },
] as const;

export const paymentServices = [
  { id: "uk_cv_assistant", label: "UK CV Assistant", href: "/uk-cv-assistant/requests" },
  { id: "document_translation", label: "Document Translation & Document Explanation", href: "/document-translation/requests" },
  { id: "cleaning", label: "Cleaning Services", href: "/cleaning/bookings" },
  { id: "personal_assistant", label: "Personal Assistant", href: "/assistance/bookings" },
  { id: "airport_pickup", label: "Airport Pickup", href: "/dashboard/bookings" },
  { id: "airport_pickup_tip", label: "Airport Pickup Driver Tip", href: "/dashboard/bookings" },
  { id: "accommodation", label: "Accommodation Services", href: "/dashboard/bookings" },
  { id: "sponsorship", label: "Sponsorship Update", href: "/sponsorship-update" },
  { id: "remote_software", label: "Remote IT Support & Device Assistance", href: "/remote-it-support/requests" },
  { id: "remote_it_support", label: "Remote IT Support & Device Assistance", href: "/remote-it-support/requests" },
  { id: "driving_lessons", label: "Driving Lesson Requests", href: "/driving-lessons" },
  { id: "removals", label: "Removals and Relocation Van Services", href: "/removals" },
  { id: "skills_development", label: "Skills Development", href: "/skills-development/requests" },
  { id: "career_pathway", label: "Professional Career Pathway", href: "/career-transition" },
  { id: "immigration_consultation", label: "Immigration Consultation", href: "/dashboard" },
  { id: "interview_preparation", label: "Interview Preparation", href: "/recruitment" },
  { id: "premium_ai", label: "Premium AI Services", href: "/dashboard/assistant" },
  { id: "subscription", label: "Subscription Plans", href: "/dashboard" },
  { id: "featured_jobs", label: "Featured Job Listings", href: "/dashboard" },
  { id: "premium_employer", label: "Premium Employer Services", href: "/dashboard" },
  { id: "marketplace", label: "Marketplace Services", href: "/dashboard" },
] as const;

export type PaymentStatus = (typeof paymentStatuses)[number]["value"];
export type PaymentServiceId = (typeof paymentServices)[number]["id"];
export type PaymentProviderId = "stripe" | "paystack" | "flutterwave" | "demo";

export const demoPaymentMethods = [
  { id: "card", label: "Card" },
  { id: "paystack", label: "Paystack" },
  { id: "flutterwave", label: "Flutterwave" },
  { id: "bank", label: "Bank transfer" },
  { id: "apple_pay", label: "Apple Pay" },
  { id: "google_pay", label: "Google Pay" },
  { id: "paypal", label: "PayPal" },
] as const;

export type DemoPaymentMethod = (typeof demoPaymentMethods)[number]["id"];

export function paymentStatusLabel(status: string) {
  return paymentStatuses.find((item) => item.value === status)?.label ?? status;
}

export function paymentServiceLabel(service: string) {
  return paymentServices.find((item) => item.id === service)?.label ?? service;
}

export function paymentServiceHref(service: string) {
  return paymentServices.find((item) => item.id === service)?.href ?? "/dashboard/payments";
}
