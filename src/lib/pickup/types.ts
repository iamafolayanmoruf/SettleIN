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
};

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
};

export type PickupBooking = {
  id: string;
  createdAt: string;
  paidAt: string | null;
  status: "awaiting_payment" | "pending_driver" | "driver_assigned" | "en_route" | "picked_up" | "completed" | "cancelled";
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
  closedByAdmin?: boolean;
};
