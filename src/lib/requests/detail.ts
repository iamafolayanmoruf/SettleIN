import type { AccommodationRequest } from "@/lib/accommodation/types";
import type { PickupBooking } from "@/lib/pickup/types";
import { drivingStatusLabel, parseDrivingInstructors, type DrivingInstructor } from "./driving-instructors";
import { parseJobMatches } from "./job-matches";
import { continueHref, requestIsOpen, type ServiceKind, type ServiceRequest } from "./shared";

export type DetailKind = "accommodation" | "pickup" | "job" | "cv" | "assistance" | "driving" | "support" | "removals" | "translation" | "citizenship" | "cleaning" | "remote_software" | "career_transition" | "skills";

export type DetailStatus =
  | "draft"
  | "submitted"
  | "pending_review"
  | "in_progress"
  | "awaiting_information"
  | "approved"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "rejected";

export type DetailField = { label: string; value: string };

export type DetailEvent = {
  title: string;
  at: string;
  actor: string;
  body: string;
  state: "done" | "current" | "upcoming";
};

export type DetailAction = {
  id: string;
  label: string;
  href?: string;
  intent: "primary" | "secondary" | "danger" | "print" | "comment" | "copy" | "share";
};

export type RequestDetail = {
  id: string;
  displayId: string;
  title: string;
  kind: DetailKind;
  typeLabel: string;
  status: DetailStatus;
  statusLabel: string;
  bannerTitle: string;
  bannerBody: string;
  nextStep: string;
  createdAt: string;
  updatedAt: string;
  progress: number;
  milestoneLabel: string;
  milestoneAt: string;
  fields: DetailField[];
  timeline: DetailEvent[];
  attachments: { name: string; uploadedAt: string; size: string; href: string }[];
  notesOpen: boolean;
  contact: { name: string; role: string; email: string; phone: string; photoUrl?: string; carPhotoUrl?: string; colour?: string; plate?: string; verified?: boolean; rating?: number; make?: string; model?: string } | null;
  relatedTitle: string;
  related: { title: string; body: string; href?: string }[];
  activity: { title: string; at: string; body: string }[];
  actions: DetailAction[];
  editHref: string;
  instructors?: DrivingInstructor[];
  chosenInstructorId?: string;
};

const typeLabels: Record<DetailKind, string> = {
  accommodation: "Accommodation",
  pickup: "Airport Pickup",
  job: "Job Support",
  cv: "CV Assistant",
  assistance: "Personal Assistant",
  driving: "Driving Lesson Assistant",
  support: "Support",
  removals: "Removals and Relocation Van Services",
  translation: "Document Translation",
  citizenship: "UK Citizenship & Life in the UK Test Preparation",
  cleaning: "Cleaning Services",
  remote_software: "Remote IT Support & Device Assistance",
  career_transition: "Career Transition Support",
  skills: "Skills Development & Learn a New Skill",
};

const statusLabels: Record<DetailStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  pending_review: "Pending Review",
  in_progress: "In Progress",
  awaiting_information: "Awaiting Information",
  approved: "Approved",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  rejected: "Rejected",
};

const pipeline: { status: DetailStatus; title: string }[] = [
  { status: "submitted", title: "Request submitted" },
  { status: "pending_review", title: "Under review" },
  { status: "in_progress", title: "Assigned" },
  { status: "approved", title: "Approved" },
  { status: "confirmed", title: "Confirmed" },
  { status: "completed", title: "Completed" },
];

export function buildRequestDetail(input: {
  request?: ServiceRequest | null;
  accommodation?: AccommodationRequest | null;
  pickup?: PickupBooking | null;
}): RequestDetail | null {
  if (input.pickup && !input.request) return fromPickup(input.pickup);
  if (!input.request) return null;
  const request = input.request;
  const kind = resolveKind(request);
  const status = resolveStatus(input.accommodation?.status || request.status);
  const updatedAt = latestDate([request.createdAt, request.repliedAt, request.closedAt, ...request.messages.map((message) => message.createdAt)]);
  const fields = fieldsFor(kind, request, input.accommodation ?? null, input.pickup ?? null);
  const contact = contactFor(kind, request, input.accommodation ?? null, input.pickup ?? null);
  const milestoneAt = milestoneDate(kind, input.accommodation ?? null, input.pickup ?? null);
  const detail: RequestDetail = {
    id: request.id,
    displayId: displayId(request.id),
    title: titleFor(kind, request, input.accommodation ?? null),
    kind,
    typeLabel: typeLabels[kind],
    status,
    statusLabel: statusLabels[status],
    bannerTitle: statusLabels[status],
    bannerBody: bannerBody(kind, status, request.adminReply),
    nextStep: nextStep(kind, status),
    createdAt: request.createdAt,
    updatedAt,
    progress: progressFor(status),
    milestoneLabel: milestoneLabel(kind),
    milestoneAt,
    fields,
    timeline: timelineFor(status, request),
    attachments: [],
    notesOpen: kind !== "job" && kind !== "cv" && requestIsOpen(request.status) && status !== "rejected",
    contact,
    relatedTitle: (kind === "job" || kind === "cv") && parseJobMatches(request.details.matches).length ? "Agencies and companies" : relatedTitle(kind),
    related: relatedFor(kind, request, input.accommodation ?? null, input.pickup ?? null),
    activity: activityFor(request),
    actions: actionsFor(kind, status, request),
    editHref: continueHref(serviceKind(kind)),
  };
  const accepted = Boolean(contact?.name || input.pickup?.driver?.name);
  return presentRemovals(presentDriving(presentJob(presentRide(detail, accepted), request), request), request);
}

function fromPickup(booking: PickupBooking): RequestDetail {
  const request: ServiceRequest = {
    id: booking.id,
    userId: "",
    email: booking.passenger.email,
    fullName: `${booking.passenger.firstName} ${booking.passenger.lastName}`.trim(),
    kind: "pickup",
    title: "Airport pickup",
    summary: [booking.flight.airportLabel, booking.destination.label, booking.flight.flightNumber].filter(Boolean).join(" · "),
    status: booking.status,
    adminReply: "",
    repliedAt: booking.driver ? booking.paidAt || booking.createdAt : "",
    closedAt: booking.status === "completed" || booking.status === "cancelled" ? booking.paidAt || booking.createdAt : "",
    createdAt: booking.createdAt,
    details: {},
    assignee: "",
    completionSummary: "",
    history: null,
    messages: [],
  };
  return buildRequestDetail({ request, pickup: booking }) as RequestDetail;
}

function presentJob(detail: RequestDetail, request: ServiceRequest): RequestDetail {
  if (detail.kind !== "job" && detail.kind !== "cv") return detail;
  const matches = parseJobMatches(request.details.matches);
  const sent = matches.length > 0;
  return {
    ...detail,
    title: "Job request",
    statusLabel: sent ? "Details sent" : "Job request sent",
    bannerTitle: sent ? "Details sent" : "Job request sent",
    bannerBody: sent
      ? "These are the places the Support Team sent. You can apply with them."
      : "Your job request has been sent. Our team will get back to you within 7 days, and it may be sooner.",
    nextStep: sent ? "Open a place and apply." : "The places where you can apply will appear here.",
    progress: sent ? 100 : 0,
    timeline: [
      { title: "Job request sent", at: request.createdAt, actor: "You", body: "Our team has your request.", state: "done" },
      { title: "Details sent", at: sent ? request.repliedAt : "", actor: "Support Team", body: sent ? "The places where you can apply are ready." : "Our team will send these within 7 days, and it may be sooner.", state: sent ? "done" : "upcoming" },
    ],
    activity: [
      { title: "Job request sent", at: request.createdAt, body: request.summary || request.title },
      ...(sent ? [{ title: "Details sent", at: request.repliedAt || request.createdAt, body: matches.map((item) => item.name).join(", ") }] : []),
    ],
    actions: sent ? [{ id: "print", label: "Print these details", intent: "print" }] : [],
    relatedTitle: "Where you can apply",
    fields: detail.fields.filter((item) => item.value),
  };
}

function presentRemovals(detail: RequestDetail, request: ServiceRequest): RequestDetail {
  if (detail.kind !== "removals") return detail;
  const paid = request.status === "paid" || request.status === "completed" || request.status === "closed";
  const awaiting = request.status === "awaiting_payment";
  const label = request.status === "submitted" ? "Request Pending" : awaiting ? "Confirmed — pay now" : paid ? "Paid" : detail.statusLabel;
  return {
    ...detail,
    statusLabel: label,
    bannerTitle: label,
    bannerBody: paid
      ? "Payment is confirmed. The driver contact is below."
      : awaiting
        ? `SettlingIN confirmed this request. Pay ${request.details.price || "the price"} to get the driver contact.`
        : "Request Pending. SettlingIN will confirm it before you pay.",
    nextStep: paid ? "Call the driver if the move plans change." : awaiting ? "Pay for this confirmed request." : "Wait for SettlingIN to confirm the request.",
    progress: paid ? 100 : awaiting ? 60 : 25,
    contact: paid ? detail.contact : null,
    actions: awaiting ? [{ id: "pay-removals", label: `Pay ${request.details.price || ""}`.trim(), intent: "primary" }, ...detail.actions] : detail.actions,
  };
}

function presentDriving(detail: RequestDetail, request: ServiceRequest): RequestDetail {
  if (detail.kind !== "driving") return detail;
  const instructors = parseDrivingInstructors(request.details.instructors);
  const chosenInstructorId = request.details.chosenInstructorId || "";
  const chosen = instructors.find((item) => item.id === chosenInstructorId);
  const label = drivingStatusLabel(request.status);
  const assigned = instructors.length > 0;
  return {
    ...detail,
    title: "Driving Lesson Assistant",
    statusLabel: label,
    bannerTitle: label,
    bannerBody: chosen
      ? `${chosen.name} is the instructor you chose. Use the contact details to start lessons.`
      : assigned
        ? "Compare the instructors below and choose the one that suits your budget and schedule."
        : "Your practical lesson request is with the SettlingIN team. Instructors near your postcode will appear here.",
    nextStep: chosen ? "Contact the instructor and start practical lessons." : assigned ? "Choose an instructor." : "Wait for instructor options.",
    progress: request.status === "completed" || request.status === "closed" ? 100 : chosen ? 75 : assigned ? 50 : 20,
    timeline: [
      { title: "Request sent", at: request.createdAt, actor: "You", body: "Your city, postcode, and lesson preferences are with the team.", state: "done" },
      { title: "Instructor assigned", at: assigned ? request.repliedAt : "", actor: "Support Team", body: assigned ? "Instructor options are ready to compare." : "The team is looking for instructors near you.", state: assigned ? "done" : "current" },
      { title: "Lessons in progress", at: chosen ? request.repliedAt : "", actor: chosen?.name || "You", body: chosen ? `You chose ${chosen.name}.` : "Choose an instructor when the options arrive.", state: chosen ? "done" : assigned ? "current" : "upcoming" },
    ],
    relatedTitle: "Instructors",
    related: assigned ? instructors.map((item) => ({
      title: item.name,
      body: instructorBody(item),
    })) : [{ title: "Instructors", body: "Instructor details appear here after the team assigns them." }],
    instructors,
    chosenInstructorId,
    contact: chosen ? { name: chosen.name, role: chosen.school || "Driving instructor", email: "", phone: chosen.phone } : detail.contact,
  };
}

function instructorBody(item: DrivingInstructor) {
  return [
    item.school ? `Driving school: ${item.school}` : "",
    item.location ? `Location: ${item.location}` : "",
    `Lessons: ${item.transmission}`,
    item.pricePerHour ? `Price per hour: £${item.pricePerHour.replace(/^£/, "")}` : "",
    item.discount ? `Block booking discount: ${item.discount}` : "",
    item.phone ? `Phone: ${item.phone}` : "",
    item.whatsapp ? `WhatsApp: ${item.whatsapp}` : "",
    item.availability ? `Availability: ${item.availability}` : "",
    item.experience ? `Experience: ${item.experience}` : "",
    item.rating ? `Rating: ${item.rating}` : "",
  ].filter(Boolean).join("\n");
}

function presentRide(detail: RequestDetail, accepted: boolean): RequestDetail {
  if (detail.kind !== "pickup") return detail;
  if (detail.status === "cancelled" || detail.status === "completed" || detail.status === "rejected") return detail;
  if (!accepted) {
    return {
      ...detail,
      status: "submitted",
      statusLabel: "Waiting for Driver",
      bannerTitle: "Waiting for Driver",
      bannerBody: "This paid booking is with every online driver partner. The first driver to accept it takes the ride.",
      nextStep: "Stay on this page. Their photo, name, car colour, number plate, and phone number show up as soon as a driver accepts.",
      timeline: [
        { title: "Ride requested", at: detail.createdAt, actor: "You", body: "Your request went straight to driver partners.", state: "done" },
        { title: "Waiting for the first driver", at: "", actor: "Driver partners", body: "The first driver to accept takes this ride. It then leaves every other driver's list.", state: "current" },
      ],
    };
  }
  return {
    ...detail,
    status: "confirmed",
    statusLabel: "Driver accepted",
    bannerTitle: "Driver accepted",
    bannerBody: detail.contact?.name ? `${detail.contact.name} accepted your request. You can call or chat with them here.` : "A driver accepted your request. You can call or chat with them here.",
    nextStep: "Use the phone number to call, or send a message in the chat.",
    timeline: [
      { title: "Ride requested", at: detail.createdAt, actor: "You", body: "Your request went straight to driver partners.", state: "done" },
      { title: "Driver accepted", at: detail.updatedAt, actor: detail.contact?.name || "Driver", body: "This ride is no longer offered to other drivers.", state: "done" },
    ],
  };
}

function resolveKind(request: ServiceRequest): DetailKind {
  if (request.kind === "job" && /\bcv\b/i.test(`${request.title} ${request.summary}`)) return "cv";
  if (request.kind === "assistance") return "assistance";
  if (request.kind === "driving") return "driving";
  if (request.kind === "removals" || request.kind === "translation" || request.kind === "citizenship" || request.kind === "cleaning" || request.kind === "remote_software" || request.kind === "career_transition" || request.kind === "skills") return request.kind;
  if (request.kind === "pickup") return "pickup";
  if (request.kind === "accommodation") return "accommodation";
  if (request.kind === "job") return "job";
  return "support";
}

function serviceKind(kind: DetailKind): ServiceKind {
  if (kind === "cv") return "job";
  if (kind === "support") return "support";
  return kind;
}

function resolveStatus(raw: string): DetailStatus {
  const value = raw.trim().toLowerCase().replace(/\s+/g, "_");
  if (value === "draft") return "draft";
  if (["submitted", "new"].includes(value)) return "submitted";
  if (["pending", "pending_review", "under_review", "agency_contacted", "matches_found", "pending_driver"].includes(value)) return "pending_review";
  if (["assigned", "in_progress", "viewing_scheduled", "en_route", "picked_up", "driver_en_route", "passenger_picked_up"].includes(value)) return "in_progress";
  if (["awaiting_information", "awaiting_payment", "more_info"].includes(value)) return "awaiting_information";
  if (["approved", "driver_assigned"].includes(value)) return "approved";
  if (value === "confirmed") return "confirmed";
  if (["completed", "closed", "trip_completed"].includes(value)) return "completed";
  if (value === "cancelled") return "cancelled";
  if (value === "rejected") return "rejected";
  return "submitted";
}

function progressFor(status: DetailStatus) {
  if (status === "cancelled" || status === "rejected") return 0;
  const rank = ["draft", "submitted", "pending_review", "awaiting_information", "in_progress", "approved", "confirmed", "completed"];
  const index = Math.max(0, rank.indexOf(status));
  return Math.round((index / (rank.length - 1)) * 100);
}

function titleFor(kind: DetailKind, request: ServiceRequest, stay: AccommodationRequest | null) {
  if (kind === "accommodation") return stay?.accommodationType ? `${stay.accommodationType} in ${stay.city}` : "Accommodation request";
  if (kind === "support") return request.title || "Support request";
  if (kind === "cv") return "CV assistance";
  return `${typeLabels[kind]} request`;
}

function bannerBody(kind: DetailKind, status: DetailStatus, reply: string) {
  if (reply && (status === "rejected" || status === "awaiting_information" || status === "completed")) return reply;
  const noun = typeLabels[kind].toLowerCase();
  if (status === "draft") return `This ${noun} request is still a draft.`;
  if (status === "submitted") return `Your ${noun} request is with SettlingIN. A reviewer will look at it next.`;
  if (status === "pending_review") return `Your ${noun} request is being reviewed.`;
  if (status === "in_progress") return `Work on your ${noun} request is underway.`;
  if (status === "awaiting_information") return reply || "We need a little more information before this can move on.";
  if (status === "approved") return `Your ${noun} request has been approved.`;
  if (status === "confirmed") return `Your ${noun} request is confirmed.`;
  if (status === "completed") return `This ${noun} request is complete.`;
  if (status === "cancelled") return `This ${noun} request was cancelled.`;
  return reply || `This ${noun} request was not approved.`;
}

function nextStep(kind: DetailKind, status: DetailStatus) {
  if (status === "draft") return "Submit the request when the details are ready.";
  if (status === "submitted" || status === "pending_review") return "Wait for the SettlingIN desk to review it.";
  if (status === "awaiting_information") return "Add the missing information in a comment.";
  if (status === "in_progress") return kind === "pickup" ? "Your driver will confirm the pickup." : "The desk will confirm the next arrangement.";
  if (status === "approved") return "Keep the confirmation details for your records.";
  if (status === "confirmed") return "Check the date and contact the assigned person if plans change.";
  if (status === "completed") return "Download or print a copy if you need a record.";
  if (status === "cancelled") return "You can start a new request when you are ready.";
  return "Read the reason, then edit and send it again if you still need help.";
}

function fieldsFor(kind: DetailKind, request: ServiceRequest, stay: AccommodationRequest | null, pickup: PickupBooking | null): DetailField[] {
  if (kind === "accommodation") return accommodationFields(request, stay);
  if (kind === "pickup") return pickupFields(request, pickup);
  if (kind === "job") return jobFields(request);
  if (kind === "cv") return cvFields(request);
  if (kind === "assistance") return assistanceFields(request);
  if (kind === "driving") return drivingFields(request);
  if (kind === "removals" || kind === "translation" || kind === "citizenship" || kind === "cleaning" || kind === "career_transition") return localServiceFields(kind, request);
  if (kind === "remote_software") return [field("City", request.details.city || ""), field("What you need", request.details.notes || request.summary)];
  if (kind === "skills") return [
    field("Reference", request.details.reference || ""),
    field("Profession", request.details.profession || ""),
    field("Experience country", request.details.experienceCountry || ""),
    field("Experience", request.details.experienceYears || ""),
    field("Looking to", request.details.goal || ""),
    field("Skill", request.details.skill || ""),
    field("Learning method", request.details.method || ""),
    field("Study schedule", request.details.schedule || ""),
    field("Course duration", request.details.duration || ""),
    field("Qualification", request.details.qualification || ""),
  ];
  return [
    field("Subject", request.title),
    field("Message", request.summary),
  ];
}

function accommodationFields(request: ServiceRequest, stay: AccommodationRequest | null): DetailField[] {
  const parts = request.summary.split(" · ").map((part) => part.trim()).filter(Boolean);
  const city = stay?.city || parts[0] || "";
  const area = stay?.area || "";
  const type = stay?.accommodationType || parts[parts.length - 2] || "";
  const budget = stay?.budget || parts[parts.length - 1] || "";
  return [
    field("Accommodation", stay?.partnerName || type),
    field("Location", [city, area].filter(Boolean).join(", ")),
    field("Address", stay?.postcodeDistrict || ""),
    field("Check-in", presentDate(stay?.moveInDate || "")),
    field("Check-out", ""),
    field("Guests", stay?.occupants || ""),
    field("Room type", [type, stay?.furnished].filter(Boolean).join(" · ")),
    field("Duration", stay?.stayLength || ""),
    field("Special requests", stay ? extras(stay) : ""),
    field("Booking reference", ""),
    field("Estimated cost", budget),
  ];
}

function extras(stay: AccommodationRequest) {
  const notes = [
    stay.notes,
    stay.billsIncluded ? "Bills included" : "",
    stay.pets === "yes" ? "Pets" : "",
    stay.parking === "yes" ? "Parking" : "",
    stay.roommate === "yes" ? "Open to a roommate" : "",
    stay.student && stay.university ? `Student · ${stay.university}` : "",
  ].filter(Boolean);
  return notes.join(". ");
}

function pickupFields(request: ServiceRequest, pickup: PickupBooking | null): DetailField[] {
  if (!pickup) {
    const parts = request.summary.split(" · ").map((part) => part.trim());
    return [
      field("Pickup date", ""),
      field("Pickup time", ""),
      field("Arrival flight", parts[2] || ""),
      field("Departure airport", ""),
      field("Arrival airport", parts[0] || ""),
      field("Pickup location", parts[0] || ""),
      field("Drop-off location", parts[1] || ""),
      field("Passenger count", ""),
      field("Luggage count", ""),
      field("Driver", ""),
      field("Vehicle", ""),
      field("Contact number", ""),
    ];
  }
  const bags = pickup.flight.largeBags + pickup.flight.cabinBags;
  return [
    field("Pickup date", presentDate(pickup.flight.arrivalDate)),
    field("Pickup time", pickup.flight.arrivalTime),
    field("Arrival flight", [pickup.flight.airline, pickup.flight.flightNumber].filter(Boolean).join(" ")),
    field("Departure airport", pickup.flight.departureCountry),
    field("Arrival airport", pickup.flight.airportLabel),
    field("Pickup location", pickup.flight.airportLabel),
    field("Drop-off location", [pickup.destination.label, pickup.destination.address].filter(Boolean).join(", ")),
    field("Passenger count", String(pickup.flight.passengers)),
    field("Luggage count", bags ? String(bags) : ""),
    field("Driver", pickup.driver?.name || ""),
    field("Vehicle", [pickup.driver?.colour, pickup.vehicleName || pickup.driver?.model].filter(Boolean).join(" · ")),
    field("Number plate", pickup.driver?.registration || ""),
    field("Contact number", pickup.driver?.phone || ""),
    field("Fare", money(pickup.totalPence)),
    field("Booking reference", pickup.reference),
  ];
}

function jobFields(request: ServiceRequest): DetailField[] {
  const parts = request.summary.split(" · ").map((part) => part.trim()).filter(Boolean);
  return [
    field("Job role", request.details.position || request.details.jobType || parts.slice(3).join(", ") || request.title),
    field("Industry", request.details.industry || ""),
    field("Employment type", request.details.industry || ""),
    field("Country", "United Kingdom"),
    field("Location", request.details.city || parts.slice(0, 3).join(", ")),
    field("Experience level", request.details.experience || ""),
    field("Right to work", request.details.requirements || ""),
    field("Support requested", request.summary),
  ];
}

function cvFields(request: ServiceRequest): DetailField[] {
  return [
    field("Current CV version", ""),
    field("Target position", request.title === "Job request" ? "" : request.title),
    field("Industry", ""),
    field("Years of experience", ""),
    field("Skills", ""),
    field("Languages", ""),
    field("LinkedIn", ""),
    field("Portfolio", ""),
    field("Requested improvements", request.summary),
  ];
}

function assistanceFields(request: ServiceRequest): DetailField[] {
  const [task, city, date, ...rest] = request.summary.split(" · ").map((part) => part.trim());
  return [
    field("Task category", task || ""),
    field("Priority", ""),
    field("Location", city || ""),
    field("Requested date", presentDate(date || "")),
    field("Deadline", ""),
    field("Description", rest.join(" · ")),
    field("Assigned assistant", ""),
    field("Communication preference", ""),
    field("Expected outcome", ""),
  ];
}

function localServiceFields(kind: "removals" | "translation" | "citizenship" | "cleaning" | "career_transition", request: ServiceRequest): DetailField[] {
  const labels: Record<typeof kind, { key: string; label: string }[]> = {
    removals: [
      { key: "city", label: "City" },
      { key: "from", label: "Moving from (Collection Address)" },
      { key: "to", label: "Moving to (Delivery Address)" },
      { key: "luggage", label: "Number of luggage" },
      { key: "date", label: "Preferred date" },
      { key: "van", label: "Van size" },
      { key: "notes", label: "What needs moving" },
      { key: "price", label: "Price" },
    ],
    translation: [
      { key: "city", label: "City" },
      { key: "document", label: "Document type" },
      { key: "fromLanguage", label: "Translate from" },
      { key: "toLanguage", label: "Translate into" },
      { key: "notes", label: "Notes" },
    ],
    citizenship: [
      { key: "city", label: "City" },
      { key: "help", label: "Help needed" },
      { key: "date", label: "Preferred date" },
      { key: "notes", label: "Notes" },
    ],
    cleaning: [
      { key: "city", label: "City" },
      { key: "property", label: "Property" },
      { key: "date", label: "Preferred date" },
      { key: "notes", label: "What needs cleaning" },
    ],
    career_transition: [
      { key: "city", label: "City" },
      { key: "currentRole", label: "Current role" },
      { key: "targetRole", label: "Role you want" },
      { key: "help", label: "Help needed" },
      { key: "notes", label: "Notes" },
    ],
  };
  return labels[kind].map((item) => field(item.label, item.key === "date" ? presentDate(request.details[item.key] || "") : request.details[item.key] || ""));
}

function drivingFields(request: ServiceRequest): DetailField[] {
  return [
    field("Name", request.details.name || request.fullName),
    field("Email", request.details.email || request.email),
    field("City", request.details.city || ""),
    field("Preferred postcode", request.details.postcode || ""),
    field("Preferred lesson days", request.details.days || request.details.schedule || ""),
    field("Preferred lesson times", request.details.times || ""),
    field("Transmission", request.details.transmission || request.details.training || ""),
    field("Number of lessons", request.details.lessonCount || ""),
    field("Additional notes", request.details.notes || ""),
  ];
}

function contactFor(kind: DetailKind, request: ServiceRequest, stay: AccommodationRequest | null, pickup: PickupBooking | null) {
  if (kind === "pickup" && pickup?.driver?.name) {
    return { name: pickup.driver.name, role: "Driver", email: "", phone: pickup.driver.phone || "", photoUrl: pickup.driver.photoUrl, carPhotoUrl: pickup.driver.carPhotoUrl, colour: pickup.driver.colour, plate: pickup.driver.registration, verified: pickup.driver.verified === true, rating: pickup.driver.rating, make: pickup.driver.make, model: pickup.driver.vehicleModel || pickup.driver.model };
  }
  if (kind === "removals" && (request.status === "paid" || request.status === "completed" || request.status === "closed") && request.details.driverName) {
    return { name: request.details.driverName, role: "Driver", email: "", phone: request.details.driverPhone || "" };
  }
  if (kind === "driving" && request.details.driverName) {
    return { name: request.details.driverName, role: "Driver", email: "", phone: request.details.driverPhone || "", photoUrl: request.details.driverPhotoUrl, carPhotoUrl: request.details.driverCarUrl, colour: request.details.driverColour, plate: request.details.driverPlate };
  }
  if (kind === "accommodation" && stay?.partnerName) {
    return { name: stay.partnerName, role: "Accommodation partner", email: "", phone: "" };
  }
  return null;
}

function relatedTitle(kind: DetailKind) {
  if (kind === "accommodation") return "Stay";
  if (kind === "pickup") return "Journey";
  if (kind === "job") return "Agencies and companies";
  if (kind === "cv") return "CV versions";
  if (kind === "driving") return "Training";
  return "Related";
}

function relatedFor(kind: DetailKind, request: ServiceRequest, stay: AccommodationRequest | null, pickup: PickupBooking | null) {
  if (kind === "accommodation") {
    const place = [stay?.city, stay?.area, stay?.postcodeDistrict].filter(Boolean).join(", ");
    return [
      { title: "Map", body: place || "Location not provided yet.", href: place ? mapHref(place) : undefined },
      { title: "Partner", body: stay?.partnerName || "No partner assigned yet." },
      { title: "Booking reference", body: "A reference appears here once a stay is confirmed." },
    ];
  }
  if (kind === "pickup" && pickup) {
    const flight = [pickup.flight.airline, pickup.flight.flightNumber].filter(Boolean).join(" ") || "Flight not provided yet.";
    return [
      { title: "Flight", body: `${flight} · ${presentDate(pickup.flight.arrivalDate)} ${pickup.flight.arrivalTime}`.trim() },
      { title: "Terminal", body: "Terminal details appear when the airport confirms them." },
      { title: "Map", body: pickup.destination.address || pickup.destination.label, href: mapHref(pickup.destination.address || pickup.destination.label) },
    ];
  }
  if (kind === "pickup") return [{ title: "Flight", body: request.summary || "Flight details are not on this request yet." }];
  if (kind === "job" || (kind === "cv" && parseJobMatches(request.details.matches).length)) {
    const matches = parseJobMatches(request.details.matches);
    if (matches.length === 0) return [{ title: "Where you can apply", body: "Our team will get back to you within 7 days, and it may be sooner. The places where you can apply will appear here." }];
    return matches.map((item) => ({
      title: item.name,
      body: [
        item.kind === "company" ? "Company" : "Agency",
        item.phone ? `Phone: ${item.phone}` : "",
        item.website ? `Website: ${item.website}` : "",
        item.address || item.place ? `Address: ${item.address || item.place}` : "",
        item.note,
      ].filter(Boolean).join("\n"),
      href: websiteHref(item.website),
    }));
  }
  if (kind === "cv") return [{ title: "Current CV", body: "Upload a CV from your profile when you have one ready.", href: "/dashboard/profile" }];
  if (kind === "driving") {
    const instructors = parseDrivingInstructors(request.details.instructors);
    if (instructors.length === 0) return [{ title: "Instructors", body: "Instructor details appear here after the team assigns them." }];
    return instructors.map((item) => ({ title: item.name, body: instructorBody(item) }));
  }
  if (kind === "assistance") return [{ title: "Task", body: request.summary || "No extra detail yet." }];
  if (kind === "removals" || kind === "translation" || kind === "citizenship" || kind === "cleaning" || kind === "remote_software" || kind === "career_transition" || kind === "skills") return [{ title: "Request", body: request.summary || "No extra detail yet." }];
  return [{ title: "Conversation", body: "Replies from SettlingIN appear in the notes below." }];
}

function milestoneLabel(kind: DetailKind) {
  if (kind === "accommodation") return "Check-in";
  if (kind === "pickup") return "Pickup";
  if (kind === "driving") return "Preferred date";
  if (kind === "assistance" || kind === "removals" || kind === "citizenship" || kind === "cleaning") return "Requested date";
  return "";
}

function milestoneDate(kind: DetailKind, stay: AccommodationRequest | null, pickup: PickupBooking | null) {
  if (kind === "accommodation") return stay?.moveInDate || "";
  if (kind === "pickup") return pickup ? `${pickup.flight.arrivalDate}T${pickup.flight.arrivalTime || "00:00"}` : "";
  return "";
}

function timelineFor(status: DetailStatus, request: ServiceRequest): DetailEvent[] {
  if (status === "cancelled" || status === "rejected") {
    return [
      { title: "Request submitted", at: request.createdAt, actor: request.fullName || "You", body: "The request was sent to SettlingIN.", state: "done" },
      { title: status === "cancelled" ? "Cancelled" : "Rejected", at: request.closedAt || request.repliedAt, actor: "SettlingIN", body: request.adminReply || nextStep(resolveKind(request), status), state: "current" },
    ];
  }
  const current = pipeline.findIndex((step) => step.status === status || (status === "awaiting_information" && step.status === "pending_review") || (status === "draft" && step.status === "submitted"));
  const index = current < 0 ? 0 : current;
  return pipeline.map((step, stepIndex) => {
    const state = stepIndex < index ? "done" : stepIndex === index ? "current" : "upcoming";
    const at = stepIndex === 0 ? request.createdAt : step.status === "pending_review" && request.repliedAt ? request.repliedAt : step.status === "completed" ? request.closedAt : "";
    return {
      title: step.title,
      at,
      actor: stepIndex === 0 ? request.fullName || "You" : "SettlingIN",
      body: state === "upcoming" ? "Not reached yet." : stepIndex === 0 ? "The request was sent to SettlingIN." : "Recorded on this request.",
      state,
    };
  });
}

function activityFor(request: ServiceRequest) {
  const events = [
    { title: "Created request", at: request.createdAt, body: request.summary || request.title },
    ...request.messages.map((message) => ({
      title: message.role === "admin" ? "Reply added" : "Comment added",
      at: message.createdAt,
      body: `${message.name}: ${message.body}`,
    })),
  ];
  if (request.adminReply && !request.messages.some((message) => message.body === request.adminReply)) {
    events.push({ title: "Desk reply", at: request.repliedAt || request.createdAt, body: request.adminReply });
  }
  if (request.closedAt) events.push({ title: "Request closed", at: request.closedAt, body: "This request is no longer open." });
  return events.sort((left, right) => left.at.localeCompare(right.at));
}

function actionsFor(kind: DetailKind, status: DetailStatus, request: ServiceRequest): DetailAction[] {
  if (kind === "job" || kind === "cv") return [];
  const edit = continueHref(serviceKind(kind));
  const support = "/dashboard/support";
  if (status === "cancelled") {
    return [
      { id: "duplicate", label: "Duplicate request", href: edit, intent: "primary" },
      { id: "new", label: "Create new request", href: edit, intent: "secondary" },
    ];
  }
  if (status === "rejected") {
    return [
      { id: "reason", label: "View reason", intent: "comment" },
      { id: "resubmit", label: "Edit and resubmit", href: edit, intent: "primary" },
      { id: "support", label: "Contact support", href: support, intent: "secondary" },
    ];
  }
  if (status === "completed") {
    return [
      { id: "print", label: "Download receipt", intent: "print" },
      { id: "summary", label: "View summary", intent: "comment" },
      { id: "similar", label: "Create similar request", href: edit, intent: "secondary" },
    ];
  }
  if (status === "approved" || status === "confirmed") {
    return [
      { id: "print", label: "Download confirmation", intent: "print" },
      { id: "documents", label: "View documents", href: "/dashboard/profile", intent: "secondary" },
      { id: "staff", label: "Contact assigned staff", intent: "comment" },
    ];
  }
  const pending: DetailAction[] = [
    { id: "edit", label: "Edit request", href: edit, intent: "primary" },
    { id: "upload", label: "Upload documents", href: "/dashboard/profile", intent: "secondary" },
    { id: "comment", label: "Add comment", intent: "comment" },
  ];
  if (requestIsOpen(request.status)) pending.splice(1, 0, { id: "cancel", label: "Cancel request", intent: "danger" });
  return pending;
}

function field(label: string, value: string) {
  return { label, value: value.trim() };
}

function displayId(id: string) {
  const compact = id.replace(/[^a-z0-9]/gi, "");
  if (compact.length <= 12) return compact.toUpperCase();
  return compact.slice(0, 8).toUpperCase();
}

function presentDate(value: string) {
  if (!value) return "";
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London" }).format(date);
}

function latestDate(values: string[]) {
  return values.filter(Boolean).sort().at(-1) || "";
}

function money(pence: number) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(pence / 100);
}

function mapHref(query: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function websiteHref(value: string) {
  const website = value.trim();
  if (!website) return undefined;
  if (/^https?:\/\//i.test(website)) return website;
  return `https://${website}`;
}

export function formatDetailDate(value: string, withTime = false) {
  if (!value) return "";
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    timeZone: "Europe/London",
  }).format(date);
}

export function daysUntil(value: string) {
  if (!value) return null;
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return null;
  const today = new Date();
  const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const target = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return Math.round((target - start) / 86400000);
}
