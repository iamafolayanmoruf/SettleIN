export type AccountType = "individual" | "partner";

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
  accountType: AccountType;
  partnerRole: string;
  onboardingComplete: boolean;
  dateOfBirth: string;
  postcode: string;
  avatarUrl: string;
  citiesCovered: string;
  areasCovered: string;
  nationalInsurance: string;
  verificationStatus: string;
  createdAt: string;
  partnerVerified?: boolean;
  partnerVerifiedAt?: string;
  partnerVerifiedBy?: string;
};

export type AuthResult = { ok: true } | { ok: false; message: string; code?: "unverified" | "exists" | "invalid" };

export type SocialProvider = "google" | "apple" | "azure";
