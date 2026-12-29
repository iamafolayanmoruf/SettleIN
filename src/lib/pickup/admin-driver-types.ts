export type AdminDriverStatus = "Available" | "Busy" | "Offline";
export type AdminVehicleSize = "small" | "large" | "xl" | "xxl";

export type AdminPickupDriver = {
  partnerId: string;
  name: string;
  phone: string;
  email: string;
  sms: boolean;
  status: AdminDriverStatus;
  rating: number;
  model: string;
  registration: string;
  vehicleSize: AdminVehicleSize;
  vehicleLabel: string;
  city: string;
  photoUrl: string;
  initials: string;
  lat: number | null;
  lng: number | null;
  verified: boolean;
  verifiedAt: string;
  verifiedBy: string;
  checksApproved: boolean;
};
