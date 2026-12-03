import type { AccountProfile } from "@/lib/auth/types";

export const partnerCategories = [
  { id: "airport_driver", label: "Airport Pickup Driver" },
  { id: "accommodation", label: "Accommodation Partner" },
  { id: "recruitment", label: "Recruitment Agency" },
  { id: "personal_assistant", label: "Personal Assistant" },
  { id: "driving_instructor", label: "Driving Instructor" },
  { id: "cv_writer", label: "CV Writer" },
  { id: "translator", label: "Translator" },
  { id: "cleaning", label: "Cleaning Service" },
  { id: "legal", label: "Legal Services" },
  { id: "financial", label: "Financial Adviser" },
  { id: "grocery", label: "Grocery Delivery" },
  { id: "volunteer", label: "Community Volunteer" },
  { id: "other", label: "Other" },
] as const;

export type PartnerCategory = (typeof partnerCategories)[number]["id"];

export type PartnerFile = { path: string; fileName: string };

export type PartnerApplication = {
  personal: {
    firstName: string;
    otherName: string;
    lastName: string;
    email: string;
    phone: string;
    dateOfBirth: string;
    gender: string;
    nationality: string;
    ethnicity: string;
    maritalStatus: string;
    languages: string;
    houseNumber: string;
    street: string;
    city: string;
    county: string;
    postcode: string;
    country: string;
  };
  category: string;
  identity: { documentType: string; document: PartnerFile | null; selfie: PartnerFile | null };
  rightToWork: { evidenceType: string; shareCode: string; document: PartnerFile | null; declaration: boolean };
  bank: { bankName: string; accountHolder: string; accountNumber: string; sortCode: string };
  nationalInsurance: string;
  professional: {
    years: string;
    areas: string;
    cities: string;
    postcodes: string;
    bio: string;
    days: string[];
    hours: string;
    emergencyName: string;
    emergencyPhone: string;
    website: string;
    linkedin: string;
    companyNumber: string;
    companyName: string;
  };
  driver: {
    licenceFront: PartnerFile | null;
    licenceBack: PartnerFile | null;
    make: string;
    model: string;
    year: string;
    colour: string;
    plate: string;
    seats: string;
    luggage: string;
    photos: Record<string, PartnerFile | null>;
    insurance: PartnerFile | null;
    mot: PartnerFile | null;
    v5c: PartnerFile | null;
    privateHire: PartnerFile | null;
  };
  assistant: { skills: string; availability: string; dbs: PartnerFile | null };
  accommodation: { businessName: string; proofOfAddress: PartnerFile | null; companyRegistration: PartnerFile | null };
  recruitment: { companyName: string; registrationNumber: string; address: string; experience: string };
};

const niPattern = /^[A-CEGHJ-PR-TW-Z]{2}\d{6}[A-D]$/;
const postcodePattern = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;

export function emptyApplication(account: AccountProfile): PartnerApplication {
  return {
    personal: {
      firstName: account.firstName === "there" ? "" : account.firstName,
      otherName: account.otherName,
      lastName: account.lastName,
      email: account.email,
      phone: account.phone,
      dateOfBirth: account.dateOfBirth,
      gender: "",
      nationality: "",
      ethnicity: "",
      maritalStatus: "",
      languages: "",
      houseNumber: "",
      street: "",
      city: "",
      county: "",
      postcode: account.postcode,
      country: "United Kingdom",
    },
    category: categoryFromRole(account.partnerRole),
    identity: { documentType: "passport", document: null, selfie: null },
    rightToWork: { evidenceType: "share_code", shareCode: "", document: null, declaration: false },
    bank: { bankName: "", accountHolder: "", accountNumber: "", sortCode: "" },
    nationalInsurance: account.nationalInsurance,
    professional: {
      years: "",
      areas: account.areasCovered,
      cities: account.citiesCovered,
      postcodes: "",
      bio: "",
      days: [],
      hours: "",
      emergencyName: "",
      emergencyPhone: "",
      website: "",
      linkedin: "",
      companyNumber: "",
      companyName: "",
    },
    driver: {
      licenceFront: null,
      licenceBack: null,
      make: "",
      model: "",
      year: "",
      colour: "",
      plate: "",
      seats: "",
      luggage: "",
      photos: { front: null, rear: null, left: null, right: null, interior: null, boot: null },
      insurance: null,
      mot: null,
      v5c: null,
      privateHire: null,
    },
    assistant: { skills: "", availability: "", dbs: null },
    accommodation: { businessName: "", proofOfAddress: null, companyRegistration: null },
    recruitment: { companyName: "", registrationNumber: "", address: "", experience: "" },
  };
}

export function mergeApplication(account: AccountProfile, payload: unknown): PartnerApplication {
  const base = emptyApplication(account);
  if (!payload || typeof payload !== "object") return base;
  return {
    ...base,
    ...(payload as Partial<PartnerApplication>),
    category: categoryFromRole(String((payload as PartnerApplication).category || "")) || base.category,
    personal: { ...base.personal, ...((payload as PartnerApplication).personal ?? {}), email: account.email },
    identity: { ...base.identity, ...((payload as PartnerApplication).identity ?? {}) },
    rightToWork: { ...base.rightToWork, ...((payload as PartnerApplication).rightToWork ?? {}) },
    bank: { ...base.bank, ...((payload as PartnerApplication).bank ?? {}) },
    professional: { ...base.professional, ...((payload as PartnerApplication).professional ?? {}) },
    driver: {
      ...base.driver,
      ...((payload as PartnerApplication).driver ?? {}),
      photos: { ...base.driver.photos, ...((payload as PartnerApplication).driver?.photos ?? {}) },
    },
    assistant: { ...base.assistant, ...((payload as PartnerApplication).assistant ?? {}) },
    accommodation: { ...base.accommodation, ...((payload as PartnerApplication).accommodation ?? {}) },
    recruitment: { ...base.recruitment, ...((payload as PartnerApplication).recruitment ?? {}) },
  };
}

export function categoryLabel(id: string) {
  return partnerCategories.find((item) => item.id === id)?.label ?? "Partner";
}

const legacyCategories: Record<string, PartnerCategory> = {
  Driver: "airport_driver",
  "Personal Assistant": "personal_assistant",
  Tutor: "driving_instructor",
  Recruiter: "recruitment",
  Lawyer: "legal",
  Cleaner: "cleaning",
  Translator: "translator",
  "Estate Agent": "accommodation",
};

export function categoryFromRole(role: string) {
  if (partnerCategories.some((item) => item.id === role)) return role;
  return legacyCategories[role] ?? "";
}

export function stepsFor(category: string) {
  const steps = [
    { id: "personal", title: "Personal information" },
    { id: "identity", title: "Identity" },
    { id: "work", title: "Right to work" },
    { id: "bank", title: "Banking" },
    { id: "ni", title: "National Insurance" },
    { id: "professional", title: "Professional information" },
  ];
  if (category === "airport_driver" || category === "driving_instructor") steps.push({ id: "driver", title: category === "airport_driver" ? "Vehicle and licence" : "Driving licence" });
  if (category === "personal_assistant") steps.push({ id: "assistant", title: "Personal assistant" });
  if (category === "accommodation") steps.push({ id: "accommodation", title: "Accommodation" });
  if (category === "recruitment") steps.push({ id: "recruitment", title: "Recruitment agency" });
  steps.push({ id: "review", title: "Review and submit" });
  return steps;
}

function adult(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const born = new Date(`${value}T00:00:00`);
  const limit = new Date();
  limit.setFullYear(limit.getFullYear() - 18);
  return !Number.isNaN(born.getTime()) && born <= limit;
}

export function validateStep(id: string, form: PartnerApplication) {
  if (id === "personal") {
    if (!form.personal.firstName.trim() || !form.personal.lastName.trim()) return "Enter your first and last name.";
    if (form.personal.phone.trim().length < 8) return "Enter a phone number.";
    if (!adult(form.personal.dateOfBirth)) return "Enter your date of birth. You need to be 18 or over.";
    if (!form.personal.gender) return "Choose a gender.";
    if (!form.personal.nationality.trim()) return "Enter your nationality.";
    if (!form.personal.ethnicity.trim()) return "Enter your ethnicity.";
    if (!form.personal.languages.trim()) return "Enter the languages you speak.";
    if (!form.personal.houseNumber.trim()) return "Enter your house number.";
    if (!form.personal.street.trim() || !form.personal.city.trim()) return "Enter your street and city.";
    if (!postcodePattern.test(form.personal.postcode.trim())) return "Enter a UK postcode, such as SW1A 1AA.";
    return "";
  }
  if (id === "category") return form.category ? "" : "Choose the service you want to provide.";
  if (id === "identity") {
    if (!form.identity.document) return "Upload a passport, driving licence, biometric residence permit, or national identity card.";
    if (!form.identity.selfie) return "Upload a clear profile photo with your face visible.";
    return "";
  }
  if (id === "work") {
    if (!form.rightToWork.declaration) return "Confirm that the information is accurate.";
    if (form.rightToWork.evidenceType === "share_code" && form.rightToWork.shareCode.trim().length < 6 && !form.rightToWork.document) return "Enter a share code or upload a right-to-work document.";
    if (form.rightToWork.evidenceType !== "share_code" && !form.rightToWork.document) return "Upload your right-to-work document.";
    return "";
  }
  if (id === "bank") {
    if (!form.bank.bankName.trim() || !form.bank.accountHolder.trim()) return "Enter the bank name and the account holder.";
    if (!/^\d{8}$/.test(form.bank.accountNumber)) return "Enter an 8-digit account number.";
    if (!/^\d{6}$/.test(form.bank.sortCode)) return "Enter a 6-digit sort code.";
    return "";
  }
  if (id === "ni") return niPattern.test(form.nationalInsurance.replace(/\s+/g, "").toUpperCase()) ? "" : "Enter a National Insurance number in the form QQ123456C.";
  if (id === "professional") {
    if (!form.professional.years.trim() || !form.professional.bio.trim()) return "Add your years of experience and a short bio.";
    if (!form.professional.areas.trim() || !form.professional.cities.trim()) return "Add the areas and cities you cover.";
    if (!form.professional.days.length || !form.professional.hours.trim()) return "Add your working days and hours.";
    if (!form.professional.emergencyName.trim() || form.professional.emergencyPhone.trim().length < 8) return "Add an emergency contact name and phone number.";
    return "";
  }
  if (id === "driver" && form.category === "airport_driver") {
    if (!form.driver.licenceFront || !form.driver.licenceBack) return "Upload the front and back of your driving licence.";
    if (!form.driver.make.trim() || !form.driver.model.trim() || !form.driver.plate.trim()) return "Enter the vehicle make, model, and registration plate.";
    if (Object.values(form.driver.photos).some((photo) => !photo)) return "Upload the front, rear, both sides, interior, and boot of the vehicle.";
    if (!form.driver.insurance) return "Upload the vehicle insurance certificate.";
    return "";
  }
  if (id === "driver") {
    if (!form.driver.licenceFront || !form.driver.licenceBack) return "Upload the front and back of your driving licence.";
    return "";
  }
  if (id === "assistant") {
    if (!form.assistant.skills.trim() || !form.assistant.availability.trim()) return "Add your skills and availability.";
    return "";
  }
  if (id === "accommodation") {
    if (!form.accommodation.proofOfAddress) return "Upload proof of address.";
    return "";
  }
  if (id === "recruitment") {
    if (!form.recruitment.companyName.trim() || !form.recruitment.address.trim() || !form.recruitment.experience.trim()) return "Add the company name, address, and your recruitment experience.";
    return "";
  }
  return "";
}

export function applicationReady(form: PartnerApplication) {
  return stepsFor(form.category).every((step) => step.id === "review" || !validateStep(step.id, form));
}
