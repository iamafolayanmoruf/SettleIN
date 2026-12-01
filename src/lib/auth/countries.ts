export type CountryDial = {
  iso: string;
  name: string;
  dial: string;
};

export const countries: CountryDial[] = [
  { iso: "GB", name: "United Kingdom", dial: "+44" },
  { iso: "NG", name: "Nigeria", dial: "+234" },
  { iso: "IN", name: "India", dial: "+91" },
  { iso: "IE", name: "Ireland", dial: "+353" },
  { iso: "GH", name: "Ghana", dial: "+233" },
  { iso: "KE", name: "Kenya", dial: "+254" },
  { iso: "ZA", name: "South Africa", dial: "+27" },
  { iso: "PK", name: "Pakistan", dial: "+92" },
  { iso: "BD", name: "Bangladesh", dial: "+880" },
  { iso: "PH", name: "Philippines", dial: "+63" },
  { iso: "US", name: "United States", dial: "+1" },
  { iso: "CA", name: "Canada", dial: "+1" },
  { iso: "AE", name: "United Arab Emirates", dial: "+971" },
  { iso: "SA", name: "Saudi Arabia", dial: "+966" },
  { iso: "CN", name: "China", dial: "+86" },
  { iso: "FR", name: "France", dial: "+33" },
  { iso: "DE", name: "Germany", dial: "+49" },
  { iso: "ES", name: "Spain", dial: "+34" },
  { iso: "IT", name: "Italy", dial: "+39" },
  { iso: "NL", name: "Netherlands", dial: "+31" },
  { iso: "PL", name: "Poland", dial: "+48" },
  { iso: "PT", name: "Portugal", dial: "+351" },
  { iso: "RO", name: "Romania", dial: "+40" },
  { iso: "AU", name: "Australia", dial: "+61" },
  { iso: "NZ", name: "New Zealand", dial: "+64" },
  { iso: "BR", name: "Brazil", dial: "+55" },
  { iso: "MX", name: "Mexico", dial: "+52" },
  { iso: "JP", name: "Japan", dial: "+81" },
  { iso: "KR", name: "South Korea", dial: "+82" },
  { iso: "SG", name: "Singapore", dial: "+65" },
  { iso: "MY", name: "Malaysia", dial: "+60" },
  { iso: "TR", name: "Turkey", dial: "+90" },
  { iso: "EG", name: "Egypt", dial: "+20" },
  { iso: "UA", name: "Ukraine", dial: "+380" },
  { iso: "SE", name: "Sweden", dial: "+46" },
  { iso: "NO", name: "Norway", dial: "+47" },
  { iso: "DK", name: "Denmark", dial: "+45" },
  { iso: "CH", name: "Switzerland", dial: "+41" },
  { iso: "BE", name: "Belgium", dial: "+32" },
  { iso: "AT", name: "Austria", dial: "+43" },
];

const timezoneToIso: Record<string, string> = {
  "Europe/London": "GB",
  "Africa/Lagos": "NG",
  "Africa/Accra": "GH",
  "Africa/Nairobi": "KE",
  "Africa/Johannesburg": "ZA",
  "Africa/Cairo": "EG",
  "Asia/Kolkata": "IN",
  "Asia/Calcutta": "IN",
  "Asia/Karachi": "PK",
  "Asia/Dhaka": "BD",
  "Asia/Manila": "PH",
  "Asia/Shanghai": "CN",
  "Asia/Dubai": "AE",
  "Asia/Riyadh": "SA",
  "Asia/Tokyo": "JP",
  "Asia/Seoul": "KR",
  "Asia/Singapore": "SG",
  "Asia/Kuala_Lumpur": "MY",
  "Europe/Dublin": "IE",
  "Europe/Paris": "FR",
  "Europe/Berlin": "DE",
  "Europe/Madrid": "ES",
  "Europe/Rome": "IT",
  "Europe/Amsterdam": "NL",
  "Europe/Warsaw": "PL",
  "Europe/Lisbon": "PT",
  "Europe/Bucharest": "RO",
  "Europe/Stockholm": "SE",
  "Europe/Oslo": "NO",
  "Europe/Copenhagen": "DK",
  "Europe/Zurich": "CH",
  "Europe/Brussels": "BE",
  "Europe/Vienna": "AT",
  "Europe/Istanbul": "TR",
  "Europe/Kyiv": "UA",
  "America/New_York": "US",
  "America/Chicago": "US",
  "America/Denver": "US",
  "America/Los_Angeles": "US",
  "America/Toronto": "CA",
  "America/Vancouver": "CA",
  "America/Sao_Paulo": "BR",
  "America/Mexico_City": "MX",
  "Australia/Sydney": "AU",
  "Pacific/Auckland": "NZ",
};

export function flagEmoji(iso: string) {
  return iso
    .toUpperCase()
    .replace(/./g, (char) => String.fromCodePoint(127397 + char.charCodeAt(0)));
}

export function findCountry(iso: string) {
  return countries.find((country) => country.iso === iso) ?? countries[0];
}

export function detectCountryIso() {
  if (typeof window === "undefined") return "GB";
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (timezoneToIso[zone]) return timezoneToIso[zone];
  } catch {
    /* ignore */
  }
  const region = navigator.language.split("-")[1]?.toUpperCase();
  if (region && countries.some((country) => country.iso === region)) return region;
  return "GB";
}
