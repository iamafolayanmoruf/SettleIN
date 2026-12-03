import type { requestStatuses } from "./options";

export type RequestStatus = (typeof requestStatuses)[number];

export type AccommodationRequest = {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  area: string;
  postcodeDistrict: string;
  accommodationType: string;
  budget: string;
  moveInDate: string;
  stayLength: string;
  occupants: string;
  furnished: string;
  billsIncluded: boolean;
  student: boolean;
  university: string;
  pets: "yes" | "no";
  parking: "yes" | "no";
  roommate: "yes" | "no";
  notes: string;
  status: RequestStatus;
  partnerId: string;
  partnerName: string;
  internalNotes: string;
  createdAt: string;
};

export type PartnerKind = "letting_agency" | "landlord" | "student" | "relocation" | "estate_agent";

export type AccommodationPartner = {
  id: string;
  name: string;
  kind: PartnerKind;
  cities: string[];
  email: string;
};

/** A future listing feed can implement this without changing the request record. */
export type ListingProvider = {
  id: string;
  name: string;
  search: (request: AccommodationRequest) => Promise<{ title: string; area: string; price: string }[]>;
};
