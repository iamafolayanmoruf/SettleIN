export const stayStages = [
  "submitted",
  "searching",
  "options",
  "pending_confirmation",
  "under_review",
  "payment_required",
  "confirmed",
  "completed",
] as const;

export type StayStage = (typeof stayStages)[number];

export type StayOption = {
  id: string;
  published: boolean;
  name: string;
  description: string;
  address: string;
  location: string;
  distance: string;
  pricePence: number;
  serviceFeePence: number;
  taxPence: number;
  depositPence: number;
  bedrooms: string;
  bathrooms: string;
  amenities: string;
  wifi: boolean;
  parking: boolean;
  furnished: string;
  nearby: string;
  availability: string;
  rules: string;
  terms: string;
  cancellation: string;
  refund: string;
  damage: string;
  paymentTerms: string;
  checkInRules: string;
  images: string[];
  videoUrl: string;
  videos: string[];
  bills: string;
  propertyType: string;
  country: string;
  postalCode: string;
  mapUrl: string;
  priceKind: "monthly" | "total";
  currency: string;
  additionalFeesPence: number;
  checkIn: string;
  beds: string;
  amenityList: string[];
  coverImage: string;
  listingUrl: string;
  nearbyAttractions: string;
  nearbyTransport: string;
  nearbySchools: string;
  nearbyHospitals: string;
  nearbyShops: string;
  smoking: string;
  petsPolicy: string;
  visitors: string;
  quietHours: string;
  checkOutRules: string;
  termsUrl: string;
  staffNotes: string;
};

export type StayEvent = { id: string; stage: StayStage; at: string; actor: string; body: string };

export type StayWorkflow = {
  stage: StayStage;
  checkoutDate: string;
  assignee: string;
  events: StayEvent[];
  options: StayOption[];
  selectedOptionId: string;
  declineReason: string;
  termsAcceptedAt: string;
  payment: { status: "unpaid" | "paid"; amountPence: number; transactionId: string; paidAt: string; method: string };
  confirmationNumber: string;
  propertyContact: string;
  emergency: string;
  review: string;
  documents: { name: string; url: string; at: string }[];
  internalNotes: string;
  requestDecision: "pending" | "approved" | "declined";
  supportDeclineReason: string;
};

export const stageLabels: Record<StayStage, string> = {
  submitted: "Accommodation Request",
  searching: "Looking for Accommodation",
  options: "Accommodation Options Available",
  pending_confirmation: "Accommodation Options Available",
  under_review: "Waiting for Approval",
  payment_required: "Payment",
  confirmed: "Payment",
  completed: "Completed",
};

export const simpleStages = [
  { id: "submitted", label: "Accommodation Request" },
  { id: "searching", label: "Looking for Accommodation" },
  { id: "options", label: "Accommodation Options Available" },
  { id: "under_review", label: "Waiting for Approval" },
  { id: "payment_required", label: "Payment" },
  { id: "completed", label: "Completed" },
] as const;

export function simpleStageIndex(stage: StayStage) {
  if (stage === "pending_confirmation") return 2;
  if (stage === "confirmed" || stage === "completed") return 5;
  const index = simpleStages.findIndex((item) => item.id === stage);
  return index < 0 ? 0 : index;
}

const declineReasons = ["Price too high", "Location not suitable", "Property does not meet expectations", "Need different options", "Other"] as const;

export function emptyWorkflow(createdAt: string): StayWorkflow {
  return {
    stage: "submitted",
    checkoutDate: "",
    assignee: "",
    events: [{ id: "created", stage: "submitted", at: createdAt, actor: "You", body: "Request submitted." }],
    options: [],
    selectedOptionId: "",
    declineReason: "",
    termsAcceptedAt: "",
    payment: { status: "unpaid", amountPence: 0, transactionId: "", paidAt: "", method: "" },
    confirmationNumber: "",
    propertyContact: "",
    emergency: "",
    review: "",
    documents: [],
    internalNotes: "",
    requestDecision: "pending",
    supportDeclineReason: "",
  };
}

export function readWorkflow(raw: unknown, createdAt: string): StayWorkflow {
  const base = emptyWorkflow(createdAt);
  if (!raw || typeof raw !== "object") return base;
  const value = raw as Partial<StayWorkflow>;
  const stage = stayStages.includes(value.stage as StayStage) ? (value.stage as StayStage) : "submitted";
  return {
    ...base,
    ...value,
    stage,
    events: Array.isArray(value.events) && value.events.length > 0 ? value.events.filter(isEvent) : base.events,
    options: Array.isArray(value.options) ? value.options.filter(isOption) : [],
    payment: { ...base.payment, ...(value.payment ?? {}) },
    documents: Array.isArray(value.documents) ? value.documents : [],
    requestDecision: value.requestDecision === "approved" || value.requestDecision === "declined" || value.requestDecision === "pending" ? value.requestDecision : stage === "submitted" ? "pending" : "approved",
    supportDeclineReason: typeof value.supportDeclineReason === "string" ? value.supportDeclineReason : "",
  };
}

export function stageMessage(stage: StayStage, paid = false) {
  if (stage === "submitted") return "Your accommodation request has been received. The support team will approve it, or decline it and tell you why.";
  if (stage === "searching") return "The support team is looking for accommodation that matches what you asked for.";
  if (stage === "options" || stage === "pending_confirmation") return "Accommodation options are ready. Compare the places, read the terms, then accept one or decline.";
  if (stage === "under_review") return "You accepted a place. Waiting for the support team to approve it.";
  if (stage === "payment_required" && paid) return "Payment received. Waiting for the support team to confirm it.";
  if (stage === "payment_required" || stage === "confirmed") return "The support team approved this place. Pay to continue.";
  return "Completed. A receipt and the accommodation details have been sent to your email.";
}

export function publishedOptions(workflow: StayWorkflow) {
  return workflow.options.filter((option) => option.published);
}

export function selectedOption(workflow: StayWorkflow) {
  return workflow.options.find((option) => option.id === workflow.selectedOptionId) ?? null;
}

export function optionTotal(option: StayOption) {
  return option.pricePence + option.serviceFeePence + option.taxPence + (option.additionalFeesPence || 0);
}

export function poundsToPence(value: unknown) {
  const amount = typeof value === "number" ? value : Number(String(value ?? "").replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(amount) || amount < 0) return 0;
  return Math.round(amount * 100);
}

export function formatPounds(pence: number) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format((pence || 0) / 100);
}

export function memberDecision(workflow: StayWorkflow, input: { action: "accept" | "decline"; optionId?: string; agreed?: boolean; reason?: string; name: string }) {
  const choosing = workflow.stage === "options" || workflow.stage === "pending_confirmation";
  if (!choosing) return { error: "This request is not waiting for a property choice." };
  if (input.action === "decline") {
    const reason = (input.reason ?? "").trim();
    if (!declineReasons.includes(reason as (typeof declineReasons)[number]) && reason.length < 3) return { error: "Choose a reason for declining." };
    return {
      workflow: advance(workflow, "searching", input.name, `Declined. ${reason}`, { selectedOptionId: "", declineReason: reason, termsAcceptedAt: "" }),
    };
  }
  const option = publishedOptions(workflow).find((item) => item.id === input.optionId);
  if (!option) return { error: "Choose a place." };
  const hasTerms = [option.terms, option.cancellation, option.refund, option.damage, option.paymentTerms].some((item) => (item ?? "").trim());
  if (hasTerms && !input.agreed) return { error: "Read and accept the terms before accepting this accommodation." };
  return {
    workflow: advance(workflow, "under_review", input.name, `Selected ${option.name}.`, {
      selectedOptionId: option.id,
      termsAcceptedAt: new Date().toISOString(),
      declineReason: "",
    }),
  };
}

export function supportDecision(workflow: StayWorkflow, action: string, payload: Record<string, unknown>, actor: string) {
  if (action === "assign") {
    return { workflow: { ...workflow, assignee: String(payload.assignee ?? "").slice(0, 120) } };
  }
  if (action === "approve_request") {
    return { workflow: advance(workflow, "searching", actor, "Request approved. Looking for accommodation.", { requestDecision: "approved", supportDeclineReason: "" }) };
  }
  if (action === "decline_request") {
    const reason = String(payload.reason ?? "").trim().slice(0, 500);
    if (reason.length < 3) return { error: "Write why this request is declined." };
    return { workflow: advance(workflow, "submitted", actor, `Request declined. ${reason}`, { requestDecision: "declined", supportDeclineReason: reason }) };
  }
  if (action === "search") {
    if (workflow.stage !== "submitted" && workflow.stage !== "searching") return { error: "Search can start from a new request." };
    return { workflow: advance(workflow, "searching", actor, "The accommodation team started looking for properties.") };
  }
  if (action === "save_option") {
    const option = cleanOption(payload.option);
    if (!option.name) return { error: "Add a property name." };
    if (workflow.requestDecision !== "approved") return { error: "Approve the request before creating an accommodation offer." };
    if (workflow.stage === "payment_required" || workflow.stage === "completed" || workflow.stage === "confirmed") {
      return { error: "This request is already past the offer stage." };
    }
    if (option.published && !option.name) return { error: "Add a property name before publishing." };
    const options = workflow.options.some((item) => item.id === option.id)
      ? workflow.options.map((item) => (item.id === option.id ? option : item))
      : [...workflow.options, option];
    return {
      workflow: {
        ...workflow,
        options,
        events: [...workflow.events, event(workflow.stage, actor, option.published ? `${option.name} was published.` : `${option.name} was saved as a draft.`)],
      },
    };
  }
  if (action === "remove_option") {
    const id = String(payload.optionId ?? "");
    return { workflow: { ...workflow, options: workflow.options.filter((item) => item.id !== id), selectedOptionId: workflow.selectedOptionId === id ? "" : workflow.selectedOptionId } };
  }
  if (action === "approve") {
    if (workflow.stage !== "under_review" || !selectedOption(workflow)) return { error: "Approve a property the member has selected." };
    const option = selectedOption(workflow)!;
    return { workflow: advance(workflow, "payment_required", actor, `${option.name} was approved. Payment is now required.`, { payment: { ...workflow.payment, amountPence: optionTotal(option), status: "unpaid" } }) };
  }
  if (action === "reject") {
    if (workflow.stage !== "under_review") return { error: "There is no selection to reject." };
    const reason = String(payload.reason ?? "").trim().slice(0, 500);
    if (reason.length < 3) return { error: "Write why this place was declined." };
    return { workflow: advance(workflow, "searching", actor, `Place declined. ${reason}`, { selectedOptionId: "", termsAcceptedAt: "", declineReason: reason }) };
  }
  if (action === "more_info") {
    const note = String(payload.note ?? "").trim().slice(0, 500);
    if (!note) return { error: "Write what you still need." };
    return { workflow: { ...workflow, events: [...workflow.events, event(workflow.stage, actor, note)] } };
  }
  if (action === "mark_paid") {
    if (workflow.stage !== "payment_required") return { error: "This request is not waiting for payment." };
    return { workflow: paidWorkflow(workflow, actor, String(payload.transactionId ?? "manual"), String(payload.method ?? "Recorded by the support team")) };
  }
  if (action === "confirm_paid") {
    if (workflow.payment.status !== "paid") return { error: "The member has not paid yet." };
    if (workflow.stage === "completed") return { error: "This request is already completed." };
    const option = selectedOption(workflow);
    return { workflow: advance(workflow, "completed", actor, option ? `${option.name} is completed.` : "Payment confirmed. The request is completed.") };
  }
  if (action === "move") {
    const next = String(payload.stage ?? "") as StayStage;
    const allowed: StayStage[] = ["submitted", "searching", "options", "under_review", "payment_required"];
    if (!allowed.includes(next)) return { error: "Choose a stage." };
    if (next === "options" && publishedOptions(workflow).length === 0) return { error: "You must create and publish at least one accommodation offer before making it available to the user." };
    if (next === "under_review" && !selectedOption(workflow)) return { error: "The member has not accepted a place yet." };
    if (next === "payment_required" && !selectedOption(workflow)) return { error: "Approve a selected place before payment." };
    return { workflow: advance(workflow, next, actor, `Moved to ${stageLabels[next]}.`) };
  }
  if (action === "complete") {
    if (workflow.stage !== "confirmed" && workflow.stage !== "completed") return { error: "Complete a confirmed booking." };
    return { workflow: advance(workflow, "completed", actor, "The booking is complete.", { propertyContact: String(payload.propertyContact ?? workflow.propertyContact).slice(0, 240), emergency: String(payload.emergency ?? workflow.emergency).slice(0, 240) }) };
  }
  if (action === "details") {
    return {
      workflow: {
        ...workflow,
        checkoutDate: String(payload.checkoutDate ?? workflow.checkoutDate).slice(0, 10),
        propertyContact: String(payload.propertyContact ?? workflow.propertyContact).slice(0, 240),
        emergency: String(payload.emergency ?? workflow.emergency).slice(0, 240),
        internalNotes: String(payload.internalNotes ?? workflow.internalNotes).slice(0, 2000),
        documents: Array.isArray(payload.documents) ? payload.documents.slice(0, 12) as StayWorkflow["documents"] : workflow.documents,
      },
    };
  }
  return { error: "That update is not available." };
}

export function markPaid(workflow: StayWorkflow, actor: string, transactionId: string, method: string) {
  if (workflow.stage !== "payment_required") return { error: "This request is not waiting for payment." };
  const number = workflow.confirmationNumber || `STY-${Date.now().toString(36).toUpperCase()}`;
  return { workflow: paidWorkflow(workflow, actor, transactionId, method, number) };
}

export function saveReview(workflow: StayWorkflow, review: string) {
  if (workflow.stage !== "completed") return { error: "A review can be left after the booking is complete." };
  const text = review.trim().slice(0, 1000);
  if (text.length < 4) return { error: "Write a short review." };
  return { workflow: { ...workflow, review: text, events: [...workflow.events, event("completed", "You", "Review added.")] } };
}

function paidWorkflow(workflow: StayWorkflow, actor: string, transactionId: string, method: string, confirmationNumber = workflow.confirmationNumber || `STY-${Date.now().toString(36).toUpperCase()}`) {
  const option = selectedOption(workflow);
  return {
    ...workflow,
    confirmationNumber,
    payment: { status: "paid" as const, amountPence: option ? optionTotal(option) : workflow.payment.amountPence, transactionId: transactionId.slice(0, 80), paidAt: new Date().toISOString(), method: method.slice(0, 80) },
    events: [...workflow.events, event("payment_required", actor, "Payment received. Waiting for the support team to confirm.")],
  };
}

function advance(workflow: StayWorkflow, stage: StayStage, actor: string, body: string, patch: Partial<StayWorkflow> = {}): StayWorkflow {
  return { ...workflow, ...patch, stage, events: [...workflow.events, event(stage, actor, body)] };
}

function event(stage: StayStage, actor: string, body: string): StayEvent {
  return { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, stage, at: new Date().toISOString(), actor, body };
}

export function emptyOffer(partial: Partial<StayOption> = {}): StayOption {
  return cleanOption({ id: partial.id || `opt-${Date.now().toString(36)}`, country: "United Kingdom", currency: "GBP", priceKind: "monthly", ...partial });
}

function textList(value: unknown, limit: number) {
  return Array.isArray(value) ? value.map((item) => String(item).trim()).filter(Boolean).slice(0, limit) : [];
}

function cleanOption(raw: unknown): StayOption {
  const value = raw && typeof raw === "object" ? raw as Partial<StayOption> : {};
  const images = textList(value.images, 12);
  const amenityList = textList(value.amenityList, 40);
  return {
    id: String(value.id || `opt-${Date.now().toString(36)}`).slice(0, 40),
    published: Boolean(value.published),
    name: String(value.name ?? "").trim().slice(0, 120),
    description: String(value.description ?? "").trim().slice(0, 2000),
    address: String(value.address ?? "").trim().slice(0, 240),
    location: String(value.location ?? "").trim().slice(0, 120),
    distance: String(value.distance ?? "").trim().slice(0, 80),
    pricePence: Number(value.pricePence) || 0,
    serviceFeePence: Number(value.serviceFeePence) || 0,
    taxPence: Number(value.taxPence) || 0,
    depositPence: Number(value.depositPence) || 0,
    bedrooms: String(value.bedrooms ?? "").slice(0, 20),
    bathrooms: String(value.bathrooms ?? "").slice(0, 20),
    amenities: String(value.amenities || amenityList.join(", ")).slice(0, 500),
    wifi: Boolean(value.wifi),
    parking: Boolean(value.parking),
    furnished: String(value.furnished ?? "").slice(0, 40),
    nearby: String(value.nearby ?? "").slice(0, 500),
    availability: String(value.availability ?? "").slice(0, 160),
    rules: String(value.rules ?? "").slice(0, 1000),
    terms: String(value.terms ?? "").slice(0, 2000),
    cancellation: String(value.cancellation ?? "").slice(0, 1000),
    refund: String(value.refund ?? "").slice(0, 1000),
    damage: String(value.damage ?? "").slice(0, 1000),
    paymentTerms: String(value.paymentTerms ?? "").slice(0, 1000),
    checkInRules: String(value.checkInRules ?? "").slice(0, 1000),
    images,
    videoUrl: String(value.videoUrl ?? "").slice(0, 400),
    videos: textList(value.videos, 4),
    bills: String(value.bills ?? "").slice(0, 160),
    propertyType: String(value.propertyType ?? "").slice(0, 80),
    country: String(value.country ?? "United Kingdom").slice(0, 80),
    postalCode: String(value.postalCode ?? "").slice(0, 16),
    mapUrl: String(value.mapUrl ?? "").slice(0, 400),
    priceKind: value.priceKind === "total" ? "total" : "monthly",
    currency: String(value.currency || "GBP").slice(0, 8),
    additionalFeesPence: Number(value.additionalFeesPence) || 0,
    checkIn: String(value.checkIn ?? "").slice(0, 20),
    beds: String(value.beds ?? "").slice(0, 20),
    amenityList,
    coverImage: String(value.coverImage ?? "").slice(0, 400),
    listingUrl: String(value.listingUrl ?? "").slice(0, 400),
    nearbyAttractions: String(value.nearbyAttractions ?? "").slice(0, 500),
    nearbyTransport: String(value.nearbyTransport ?? "").slice(0, 500),
    nearbySchools: String(value.nearbySchools ?? "").slice(0, 500),
    nearbyHospitals: String(value.nearbyHospitals ?? "").slice(0, 500),
    nearbyShops: String(value.nearbyShops ?? "").slice(0, 500),
    smoking: String(value.smoking ?? "").slice(0, 240),
    petsPolicy: String(value.petsPolicy ?? "").slice(0, 240),
    visitors: String(value.visitors ?? "").slice(0, 240),
    quietHours: String(value.quietHours ?? "").slice(0, 240),
    checkOutRules: String(value.checkOutRules ?? "").slice(0, 500),
    termsUrl: String(value.termsUrl ?? "").slice(0, 400),
    staffNotes: String(value.staffNotes ?? "").slice(0, 2000),
  };
}

function isEvent(value: unknown): value is StayEvent {
  return Boolean(value && typeof value === "object" && "stage" in value && "at" in value);
}

function isOption(value: unknown): value is StayOption {
  return Boolean(value && typeof value === "object" && "id" in value && "name" in value);
}

export function legacyStatus(stage: StayStage) {
  if (stage === "submitted") return "submitted";
  if (stage === "searching") return "in_progress";
  if (stage === "options" || stage === "pending_confirmation") return "matches_found";
  if (stage === "under_review") return "under_review";
  if (stage === "payment_required") return "viewing_scheduled";
  if (stage === "confirmed" || stage === "completed") return "completed";
  return "submitted";
}

export { declineReasons };
