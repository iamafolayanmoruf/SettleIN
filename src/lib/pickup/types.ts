export type VehicleConfig = {
  id: string;
  name: string;
  description: string;
  passengers: number;
  largeBags: number;
  cabinBags: number;
  baseFarePence: number;
  perMilePence: number;
  perMinutePence: number;
  multiplier: number;
  comfort?: string;
};

export type AddonConfig = {
  id: string;
  name: string;
  description: string;
  pricePence: number;
};

export type PeakWindow = {
  startHour: number;
  endHour: number;
  surchargeBps: number;
  label: string;
};

export type PricingConfig = {
  currency: "GBP";
  airportFeePence: number;
  vehicles: VehicleConfig[];
  addons: AddonConfig[];
  peakWindows: PeakWindow[];
  night: PeakWindow;
  holidaySurchargeBps: number;
  holidayLabel: string;
  holidays: string[];
  discounts: { code: string; label: string; percentOff: number; active: boolean }[];
  offers: { id: string; label: string; percentOff: number; active: boolean }[];
  assignmentMinutes?: number;
  bookingFeePence?: number;
};

export const PICKUP_BASE_FARE_PENCE = 1000;
export const PICKUP_PER_MILE_PENCE = 300;
export const PICKUP_AIRPORT_FEE_PENCE = 800;
export const PICKUP_BOOKING_FEE_PENCE = 500;
export const PICKUP_COMMISSION_BPS = 1000;

export type Destination = {
  id: string;
  label: string;
  address: string;
  city: string;
  county: string;
  postcode: string;
  lat: number;
  lng: number;
};

export type PlaceSuggestion = {
  id: string;
  label: string;
  secondary: string;
};

export type FareLine = {
  vehicleId: string;
  available: boolean;
  unavailableReason: string | null;
  basePence: number;
  distancePence: number;
  timePence: number;
  airportPence: number;
  bookingPence?: number;
  multiplier: number;
  surchargeLabel: string | null;
  surchargePence: number;
  discountLabel: string | null;
  discountPence: number;
  farePence: number;
};

export type RouteQuote = {
  provider: "google" | "estimate";
  miles: number;
  minutes: number;
  path: { lat: number; lng: number }[];
  origin: { lat: number; lng: number; label: string };
  destination: Destination;
  fares: FareLine[];
  addons: AddonConfig[];
  discountMessage: string | null;
};

export type DriverProfile = {
  name: string;
  rating: number;
  model: string;
  registration: string;
  phone: string;
  initials: string;
  etaMinutes: number;
  partnerId?: string;
  colour?: string;
  photoPath?: string;
  carPhotoPath?: string;
  photoUrl?: string;
  carPhotoUrl?: string;
  email?: string;
  company?: string;
  make?: string;
  vehicleModel?: string;
  verified?: boolean;
};

export type PickupStatus =
  | "awaiting_payment"
  | "pending_driver"
  | "assignment_pending"
  | "driver_assigned"
  | "preparing"
  | "en_route"
  | "picked_up"
  | "completed"
  | "cancelled";

export type PickupAssignment = {
  partnerId: string;
  name: string;
  assignedAt: string;
  expiresAt: string | null;
  assignedBy: "admin" | "driver";
  adminEmail?: string;
};

export type PickupAuditEntry = {
  id: string;
  bookingId: string;
  reference: string;
  driverName: string;
  adminEmail: string;
  action: "Assigned" | "Accepted" | "Declined" | "Cancelled" | "Reassigned" | "Expired" | "Broadcast" | "Ignored" | "Override";
  reason: string;
  createdAt: string;
};

export type PickupBooking = {
  id: string;
  createdAt: string;
  paidAt: string | null;
  status: PickupStatus;
  reference: string;
  paymentReference: string;
  paymentMethod: string | null;
  passenger: { firstName: string; lastName: string; email: string; phone: string };
  flight: {
    airportId: string;
    airportLabel: string;
    departureCountry: string;
    airline: string;
    flightNumber: string;
    arrivalDate: string;
    arrivalTime: string;
    passengers: number;
    largeBags: number;
    cabinBags: number;
    childSeat: boolean;
    assistance: boolean;
    notes: string;
  };
  destination: Destination;
  vehicleId: string;
  vehicleName: string;
  addonIds: string[];
  promoCode: string;
  quote: RouteQuote;
  totalPence: number;
  stripeSessionId: string | null;
  driver: DriverProfile | null;
  email: { sentAt: string; provider: "resend" | "preview"; to: string; subject: string; html: string } | null;
  rideStartedAt?: string;
  driverCompletedAt?: string;
  memberConfirmedAt?: string;
  tripCompletedAt?: string;
  trackingActive?: boolean;
  lastLocationAt?: string;
  lastLatitude?: number;
  lastLongitude?: number;
  passengerLocation?: { lat: number; lng: number; at: string };
  closedByAdmin?: boolean;
  assignment?: PickupAssignment | null;
  ignoredDriverIds?: string[];
  cancelledAt?: string;
  cancelReason?: string;
  cancelledBy?: string;
  finance?: PickupFinance;
};

export type PickupPayoutStatus = "pending" | "processing" | "paid" | "";

export type PickupFinance = {
  customerTotalPence: number;
  basePence: number;
  distancePence: number;
  airportFeePence: number;
  bookingFeePence: number;
  addonPence: number;
  driverGrossPence: number;
  commissionPence: number;
  driverEarningsPence: number;
  tipPence: number;
  profitPence: number;
  paymentStatus: string;
  payoutStatus: PickupPayoutStatus;
  payoutDate: string | null;
  payoutReference: string;
  refundStatus: string;
  settledAt: string | null;
};

export type PickupFinanceEvent = {
  id: string;
  bookingId: string;
  reference: string;
  kind: "payment_received" | "booking_fee_collected" | "commission_calculated" | "driver_earnings_calculated" | "tip_added" | "payout_processed" | "refund_issued";
  at: string;
  userId: string;
  driverId: string;
  transactionReference: string;
  amountPence: number;
};
