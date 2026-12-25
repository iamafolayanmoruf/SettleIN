export const itSupportPricePence = 2000;
export const itSupportPriceLabel = "£20.00";
export const itSupportMaxBytes = 25 * 1024 * 1024;
export const itSupportMinDescription = 100;
export const itSupportServiceName = "Remote IT Support & Device Assistance";
export const itSupportHref = "/remote-it-support";

export const itSupportAcknowledgement =
  "I understand that the £20 fee covers one remote support session (up to 60 minutes) for one device and one primary issue. If additional work is required beyond this scope, I may receive a separate quotation for approval before any further work is carried out.";

export const itDeviceTypes = [
  "Windows Laptop",
  "Windows Desktop",
  "MacBook",
  "iMac",
  "Linux Computer",
  "Chromebook",
  "Android Phone",
  "iPhone",
  "iPad",
  "Android Tablet",
  "Other",
] as const;

export const itDeviceBrands = [
  "Dell",
  "HP",
  "Lenovo",
  "ASUS",
  "Acer",
  "Apple",
  "Samsung",
  "Huawei",
  "Microsoft Surface",
  "Toshiba",
  "Other",
] as const;

export const itSupportGroups = [
  {
    id: "performance",
    label: "Device Performance",
    options: [
      "Laptop running slowly",
      "Laptop optimisation",
      "Speed up computer",
      "Virus removal",
      "Malware removal",
      "Windows updates",
      "macOS updates",
      "Storage clean-up",
      "General troubleshooting",
      "Others (Specify)",
    ],
  },
  {
    id: "software",
    label: "Software Installation",
    options: [
      "Microsoft Word",
      "Microsoft Excel",
      "Microsoft PowerPoint",
      "Microsoft Office",
      "Adobe Acrobat Reader",
      "Google Chrome",
      "Mozilla Firefox",
      "Zoom",
      "Microsoft Teams",
      "WhatsApp Desktop",
      "VLC Media Player",
      "WinRAR",
      "7-Zip",
      "Canva",
      "Visual Studio Code",
      "Notepad++",
      "AnyDesk",
      "TeamViewer",
      "OneDrive",
      "Google Drive",
      "Dropbox",
      "Other Software (Please Specify)",
    ],
  },
  {
    id: "setup",
    label: "Device Setup",
    options: [
      "New Laptop Setup",
      "Email Setup",
      "Printer Setup",
      "Wi-Fi Setup",
      "Cloud Storage Setup",
      "File Organisation",
      "Backup Configuration",
      "Others Specify",
    ],
  },
  {
    id: "training",
    label: "Learn How To Use Software",
    options: [
      "Microsoft Word",
      "Excel",
      "PowerPoint",
      "Outlook",
      "ChatGPT",
      "Canva",
      "Zoom",
      "Microsoft Teams",
      "LinkedIn",
      "Google Drive",
      "Gmail",
      "Windows",
      "macOS",
      "General Computer Skills",
    ],
  },
  {
    id: "other",
    label: "Other Technical Support",
    options: [],
  },
] as const;

export const itSupportMethods = [
  "Remote Desktop Support",
  "Video Call",
  "Phone Call",
  "Live Chat",
] as const;

export const itSupportStatuses = [
  { value: "awaiting_payment", label: "Awaiting Payment" },
  { value: "paid", label: "Paid" },
  { value: "waiting_assignment", label: "Waiting for Technician Assignment" },
  { value: "technician_assigned", label: "Technician Assigned" },
  { value: "appointment_scheduled", label: "Appointment Scheduled" },
  { value: "support_in_progress", label: "Support in Progress" },
  { value: "awaiting_confirmation", label: "Awaiting User Confirmation" },
  { value: "completed", label: "Completed" },
  { value: "closed", label: "Closed" },
] as const;

export type ItSupportStatus = (typeof itSupportStatuses)[number]["value"];

export function itSupportStatusLabel(status: string) {
  return itSupportStatuses.find((item) => item.value === status)?.label ?? status.replaceAll("_", " ");
}

export function itSupportFileAllowed(name: string, size: number) {
  return size > 0 && size <= itSupportMaxBytes && /\.(jpe?g|png|pdf|docx|mp4)$/i.test(name);
}

export function itSupportFileFormat(name: string) {
  return name.split(".").pop()?.toLowerCase() || "file";
}

export function safeItSupportFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
}

export function poundsFromPence(pence: number) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(pence / 100);
}
