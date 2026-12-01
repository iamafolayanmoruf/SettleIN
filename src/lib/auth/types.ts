export type AccountProfile = {
  id: string;
  firstName: string;
  otherName: string;
  lastName: string;
  email: string;
  phone: string;
  countryIso: string;
  marketing: boolean;
  emailVerified: boolean;
};

export type AuthResult = { ok: true } | { ok: false; message: string; code?: "unverified" | "exists" | "invalid" };

export type SocialProvider = "google" | "apple" | "azure";
