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

export type DocumentRecord = { uploadedAt: string; expires: string; status: "pending" | "verified" | "rejected" };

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
  identity: { country: string; documentType: string; document: PartnerFile | null; selfie: PartnerFile | null };
  rightToWork: { evidenceType: string; shareCode: string; document: PartnerFile | null; declaration: boolean };
  bank: { bankName: string; accountHolder: string; accountNumber: string; sortCode: string; statement: PartnerFile | null };
  confirmed: boolean;
  profilePhoto: string;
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
    licenceNumber: string;
    licenceExpiry: string;
    dvlaCode: string;
    privateHireDriver: PartnerFile | null;
    dbs: PartnerFile | null;
    fuel: string;
    accessibility: string;
    ownVehicle: "" | "yes" | "no";
    inspection: PartnerFile | null;
    records: Record<string, DocumentRecord>;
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
    profilePhoto: account.avatarUrl || "",
    confirmed: false,
    category: categoryFromRole(account.partnerRole),
    identity: { country: "", documentType: "passport", document: null, selfie: null },
    rightToWork: { evidenceType: "share_code", shareCode: "", document: null, declaration: false },
    bank: { bankName: "", accountHolder: "", accountNumber: "", sortCode: "", statement: null },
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
      licenceNumber: "",
      licenceExpiry: "",
      dvlaCode: "",
      privateHireDriver: null,
      dbs: null,
      fuel: "",
      accessibility: "",
      ownVehicle: "",
      inspection: null,
      records: {},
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
    profilePhoto: String((payload as PartnerApplication).profilePhoto || base.profilePhoto),
    confirmed: (payload as PartnerApplication).confirmed === true,
    personal: { ...base.personal, ...((payload as PartnerApplication).personal ?? {}), email: account.email },
    identity: { ...base.identity, ...((payload as PartnerApplication).identity ?? {}), country: String((payload as PartnerApplication).identity?.country || "") },
    rightToWork: { ...base.rightToWork, ...((payload as PartnerApplication).rightToWork ?? {}) },
    bank: { ...base.bank, ...((payload as PartnerApplication).bank ?? {}), statement: (payload as PartnerApplication).bank?.statement ?? null },
    professional: { ...base.professional, ...((payload as PartnerApplication).professional ?? {}) },
    driver: {
      ...base.driver,
      ...((payload as PartnerApplication).driver ?? {}),
      photos: { ...base.driver.photos, ...((payload as PartnerApplication).driver?.photos ?? {}) },
      records: { ...base.driver.records, ...((payload as PartnerApplication).driver?.records ?? {}) },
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
  Drivers: "airport_driver",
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
  if (category === "airport_driver") {
    return [
      { id: "personal", title: "Personal Information" },
      { id: "identity", title: "Identity Verification" },
      { id: "licence", title: "Driving Licence" },
      { id: "driverCheck", title: "Driver Verification" },
      { id: "vehicle", title: "Vehicle Information" },
      { id: "vehicleDocs", title: "Vehicle Documents" },
      { id: "bank", title: "Banking Details" },
      { id: "review", title: "Review & Submit" },
    ];
  }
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

export function identityDocumentOptions(country: string, driver = false): [string, string][] {
  if (country === "United Kingdom") {
    return driver
      ? [
          ["passport", "Passport"],
          ["biometric_residence_permit", "UK biometric residence permit"],
          ["national_identity_card", "Government-issued photo ID"],
        ]
      : [
          ["passport", "Passport"],
          ["driving_licence", "UK driving licence"],
          ["biometric_residence_permit", "UK biometric residence permit"],
          ["national_identity_card", "Government-issued photo ID"],
        ];
  }
  if (country === "Ireland") {
    return driver
      ? [
          ["passport", "Passport"],
          ["biometric_residence_permit", "Irish residence permit"],
          ["national_identity_card", "National identity card"],
        ]
      : [
          ["passport", "Passport"],
          ["driving_licence", "Irish driving licence"],
          ["biometric_residence_permit", "Irish residence permit"],
          ["national_identity_card", "National identity card"],
        ];
  }
  return driver
    ? [
        ["passport", "Passport"],
        ["national_identity_card", "National identity card"],
        ["biometric_residence_permit", "Residence permit"],
      ]
    : [
        ["passport", "Passport"],
        ["national_identity_card", "National identity card"],
        ["driving_licence", "Driving licence"],
        ["biometric_residence_permit", "Residence permit"],
      ];
}

export function identityDocumentLabel(country: string, documentType: string, driver = false) {
  return identityDocumentOptions(country, driver).find(([value]) => value === documentType)?.[1] || documentType.replaceAll("_", " ");
}

export function validateStep(id: string, form: PartnerApplication) {
  if (id === "personal" && form.category === "airport_driver") return driverPersonalProblem(form);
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
  if (id === "identity" && form.category === "airport_driver") {
    if (!form.identity.country.trim()) return "Choose the country your identity document is from.";
    if (!form.identity.document) return "Upload the identity document for the country you chose.";
    return "";
  }
  if (id === "identity") {
    if (!form.identity.country.trim()) return "Choose the country your identity document is from.";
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
    if (form.category === "airport_driver" && !form.bank.statement) return "Upload a recent bank statement.";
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
  if (id === "licence") return licenceProblem(form);
  if (id === "driverCheck") return driverCheckProblem(form);
  if (id === "vehicle") return vehicleProblem(form);
  if (id === "vehicleDocs") return vehicleDocsProblem(form);
  if (id === "review" && form.category === "airport_driver" && !form.confirmed) return "Confirm that the information and documents are accurate and up to date.";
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
  return stepsFor(form.category).every((step) => !validateStep(step.id, form));
}

export function firstIncompleteStep(form: PartnerApplication) {
  const steps = stepsFor(form.category);
  const index = steps.findIndex((step) => step.id !== "review" && validateStep(step.id, form));
  if (index >= 0) return { index, title: steps[index].title, problem: validateStep(steps[index].id, form) };
  const review = steps.findIndex((step) => step.id === "review");
  if (review >= 0 && validateStep("review", form)) return { index: review, title: steps[review].title, problem: validateStep("review", form) };
  return null;
}

function driverPersonalProblem(form: PartnerApplication) {
  if (!form.personal.firstName.trim() || !form.personal.lastName.trim()) return "Enter your first and last name.";
  if (!adult(form.personal.dateOfBirth)) return "Enter your date of birth. You need to be 18 or over.";
  if (!form.personal.email.includes("@")) return "Enter your email address.";
  if (form.personal.phone.trim().length < 8) return "Enter a mobile number.";
  if (!form.personal.houseNumber.trim() && !form.personal.street.trim()) return "Enter your residential address.";
  if (!form.personal.city.trim()) return "Enter your city.";
  if (!postcodePattern.test(form.personal.postcode.trim())) return "Enter a UK postcode, such as SW1A 1AA.";
  if (!form.personal.country.trim()) return "Enter your country.";
  if (!niPattern.test(form.nationalInsurance.replace(/\s+/g, "").toUpperCase())) return "Enter a National Insurance number in the form QQ123456C.";
  if (!form.professional.emergencyName.trim() || form.professional.emergencyPhone.trim().length < 8) return "Add an emergency contact name and number.";
  if (!form.identity.selfie && !form.profilePhoto) return "Upload a profile photo.";
  return "";
}

function futureDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return !Number.isNaN(date.getTime()) && date >= today;
}

function licenceProblem(form: PartnerApplication) {
  if (form.driver.licenceNumber.trim().length < 5) return "Enter your driving licence number.";
  if (!futureDate(form.driver.licenceExpiry)) return "Enter a driving licence expiry date that has not passed.";
  if (!form.driver.licenceFront || !form.driver.licenceBack) return "Upload the front and back of your UK driving licence.";
  return "";
}

function driverCheckProblem(form: PartnerApplication) {
  if (form.driver.dvlaCode.trim().length < 6) return "Enter your DVLA licence check code.";
  if (!form.driver.privateHireDriver) return "Upload your private hire driver licence.";
  if (!form.driver.dbs) return "Upload your DBS certificate.";
  if (!form.rightToWork.document) return "Upload proof of your right to work in the UK.";
  return "";
}

function vehicleProblem(form: PartnerApplication) {
  if (form.driver.ownVehicle === "no") return "";
  if (form.driver.ownVehicle !== "yes") return "Say whether you will use your own vehicle.";
  if (!form.driver.make.trim() || !form.driver.model.trim()) return "Enter the vehicle make and model.";
  if (!/^\d{4}$/.test(form.driver.year) || Number(form.driver.year) < 1990) return "Enter the vehicle year.";
  if (!form.driver.colour.trim() || form.driver.plate.trim().length < 2) return "Enter the vehicle colour and registration number.";
  if (!/^\d+$/.test(form.driver.seats) || Number(form.driver.seats) < 1) return "Enter the number of seats.";
  if (!form.driver.fuel) return "Choose the fuel type.";
  return "";
}

function vehicleDocsProblem(form: PartnerApplication) {
  if (form.driver.ownVehicle === "no") return "";
  if (!form.driver.v5c) return "Upload the vehicle registration certificate (V5C).";
  if (!form.driver.privateHire) return "Upload the private hire vehicle licence.";
  if (!form.driver.insurance) return "Upload the vehicle insurance certificate.";
  return "";
}
