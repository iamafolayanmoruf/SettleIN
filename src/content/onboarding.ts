export type OnboardingDraft = {
  step: number;
  countryCode: string;
  airport: string;
  airportOther: string;
  city: string;
  cityOther: string;
  reason: string;
  arrivalDate: string;
  flightNumber: string;
  arrivalTime: string;
  pickup: "" | "yes" | "later" | "no";
  passengers: number;
  luggage: number;
  vehicle: string;
  pickupAddress: string;
  accommodation: string;
  services: string[];
  servicesTouched: boolean;
  completed: boolean;
};

export const STORAGE_KEY = "settlein-onboarding-v1";

export const emptyDraft: OnboardingDraft = {
  step: 0,
  countryCode: "",
  airport: "",
  airportOther: "",
  city: "",
  cityOther: "",
  reason: "",
  arrivalDate: "",
  flightNumber: "",
  arrivalTime: "",
  pickup: "",
  passengers: 1,
  luggage: 1,
  vehicle: "",
  pickupAddress: "",
  accommodation: "",
  services: [],
  servicesTouched: false,
  completed: false,
};

export const STEP_COUNT = 10;

const countryRows: [string, string][] = [
  ["AF", "Afghanistan"],
  ["AL", "Albania"],
  ["DZ", "Algeria"],
  ["AD", "Andorra"],
  ["AO", "Angola"],
  ["AG", "Antigua and Barbuda"],
  ["AR", "Argentina"],
  ["AM", "Armenia"],
  ["AU", "Australia"],
  ["AT", "Austria"],
  ["AZ", "Azerbaijan"],
  ["BS", "Bahamas"],
  ["BH", "Bahrain"],
  ["BD", "Bangladesh"],
  ["BB", "Barbados"],
  ["BY", "Belarus"],
  ["BE", "Belgium"],
  ["BZ", "Belize"],
  ["BJ", "Benin"],
  ["BT", "Bhutan"],
  ["BO", "Bolivia"],
  ["BA", "Bosnia and Herzegovina"],
  ["BW", "Botswana"],
  ["BR", "Brazil"],
  ["BN", "Brunei"],
  ["BG", "Bulgaria"],
  ["BF", "Burkina Faso"],
  ["BI", "Burundi"],
  ["CV", "Cabo Verde"],
  ["KH", "Cambodia"],
  ["CM", "Cameroon"],
  ["CA", "Canada"],
  ["CF", "Central African Republic"],
  ["TD", "Chad"],
  ["CL", "Chile"],
  ["CN", "China"],
  ["CO", "Colombia"],
  ["KM", "Comoros"],
  ["CG", "Congo"],
  ["CD", "Congo (Democratic Republic)"],
  ["CR", "Costa Rica"],
  ["CI", "Côte d'Ivoire"],
  ["HR", "Croatia"],
  ["CU", "Cuba"],
  ["CY", "Cyprus"],
  ["CZ", "Czechia"],
  ["DK", "Denmark"],
  ["DJ", "Djibouti"],
  ["DM", "Dominica"],
  ["DO", "Dominican Republic"],
  ["EC", "Ecuador"],
  ["EG", "Egypt"],
  ["SV", "El Salvador"],
  ["GQ", "Equatorial Guinea"],
  ["ER", "Eritrea"],
  ["EE", "Estonia"],
  ["SZ", "Eswatini"],
  ["ET", "Ethiopia"],
  ["FJ", "Fiji"],
  ["FI", "Finland"],
  ["FR", "France"],
  ["GA", "Gabon"],
  ["GM", "Gambia"],
  ["GE", "Georgia"],
  ["DE", "Germany"],
  ["GH", "Ghana"],
  ["GR", "Greece"],
  ["GD", "Grenada"],
  ["GT", "Guatemala"],
  ["GN", "Guinea"],
  ["GW", "Guinea-Bissau"],
  ["GY", "Guyana"],
  ["HT", "Haiti"],
  ["HN", "Honduras"],
  ["HK", "Hong Kong"],
  ["HU", "Hungary"],
  ["IS", "Iceland"],
  ["IN", "India"],
  ["ID", "Indonesia"],
  ["IR", "Iran"],
  ["IQ", "Iraq"],
  ["IE", "Ireland"],
  ["IL", "Israel"],
  ["IT", "Italy"],
  ["JM", "Jamaica"],
  ["JP", "Japan"],
  ["JO", "Jordan"],
  ["KZ", "Kazakhstan"],
  ["KE", "Kenya"],
  ["KI", "Kiribati"],
  ["XK", "Kosovo"],
  ["KW", "Kuwait"],
  ["KG", "Kyrgyzstan"],
  ["LA", "Laos"],
  ["LV", "Latvia"],
  ["LB", "Lebanon"],
  ["LS", "Lesotho"],
  ["LR", "Liberia"],
  ["LY", "Libya"],
  ["LI", "Liechtenstein"],
  ["LT", "Lithuania"],
  ["LU", "Luxembourg"],
  ["MO", "Macao"],
  ["MG", "Madagascar"],
  ["MW", "Malawi"],
  ["MY", "Malaysia"],
  ["MV", "Maldives"],
  ["ML", "Mali"],
  ["MT", "Malta"],
  ["MH", "Marshall Islands"],
  ["MR", "Mauritania"],
  ["MU", "Mauritius"],
  ["MX", "Mexico"],
  ["FM", "Micronesia"],
  ["MD", "Moldova"],
  ["MC", "Monaco"],
  ["MN", "Mongolia"],
  ["ME", "Montenegro"],
  ["MA", "Morocco"],
  ["MZ", "Mozambique"],
  ["MM", "Myanmar"],
  ["NA", "Namibia"],
  ["NR", "Nauru"],
  ["NP", "Nepal"],
  ["NL", "Netherlands"],
  ["NZ", "New Zealand"],
  ["NI", "Nicaragua"],
  ["NE", "Niger"],
  ["NG", "Nigeria"],
  ["KP", "North Korea"],
  ["MK", "North Macedonia"],
  ["NO", "Norway"],
  ["OM", "Oman"],
  ["PK", "Pakistan"],
  ["PW", "Palau"],
  ["PS", "Palestine"],
  ["PA", "Panama"],
  ["PG", "Papua New Guinea"],
  ["PY", "Paraguay"],
  ["PE", "Peru"],
  ["PH", "Philippines"],
  ["PL", "Poland"],
  ["PT", "Portugal"],
  ["PR", "Puerto Rico"],
  ["QA", "Qatar"],
  ["RO", "Romania"],
  ["RU", "Russia"],
  ["RW", "Rwanda"],
  ["KN", "Saint Kitts and Nevis"],
  ["LC", "Saint Lucia"],
  ["VC", "Saint Vincent and the Grenadines"],
  ["WS", "Samoa"],
  ["SM", "San Marino"],
  ["ST", "São Tomé and Príncipe"],
  ["SA", "Saudi Arabia"],
  ["SN", "Senegal"],
  ["RS", "Serbia"],
  ["SC", "Seychelles"],
  ["SL", "Sierra Leone"],
  ["SG", "Singapore"],
  ["SK", "Slovakia"],
  ["SI", "Slovenia"],
  ["SB", "Solomon Islands"],
  ["SO", "Somalia"],
  ["ZA", "South Africa"],
  ["KR", "South Korea"],
  ["SS", "South Sudan"],
  ["ES", "Spain"],
  ["LK", "Sri Lanka"],
  ["SD", "Sudan"],
  ["SR", "Suriname"],
  ["SE", "Sweden"],
  ["CH", "Switzerland"],
  ["SY", "Syria"],
  ["TW", "Taiwan"],
  ["TJ", "Tajikistan"],
  ["TZ", "Tanzania"],
  ["TH", "Thailand"],
  ["TL", "Timor-Leste"],
  ["TG", "Togo"],
  ["TO", "Tonga"],
  ["TT", "Trinidad and Tobago"],
  ["TN", "Tunisia"],
  ["TR", "Turkey"],
  ["TM", "Turkmenistan"],
  ["TV", "Tuvalu"],
  ["UG", "Uganda"],
  ["UA", "Ukraine"],
  ["AE", "United Arab Emirates"],
  ["GB", "United Kingdom"],
  ["US", "United States"],
  ["UY", "Uruguay"],
  ["UZ", "Uzbekistan"],
  ["VU", "Vanuatu"],
  ["VA", "Vatican City"],
  ["VE", "Venezuela"],
  ["VN", "Vietnam"],
  ["YE", "Yemen"],
  ["ZM", "Zambia"],
  ["ZW", "Zimbabwe"],
];

export const countries = countryRows
  .map(([code, name]) => ({ code, name }))
  .sort((a, b) => a.name.localeCompare(b.name));

export function flagEmoji(code: string) {
  if (code.length !== 2) return "🌍";
  return [...code.toUpperCase()].map((char) => String.fromCodePoint(127397 + char.charCodeAt(0))).join("");
}

export function countryName(code: string) {
  return countries.find((country) => country.code === code)?.name ?? "";
}

export const airports = [
  { id: "LHR", name: "Heathrow Airport", code: "LHR" },
  { id: "LGW", name: "Gatwick Airport", code: "LGW" },
  { id: "STN", name: "Stansted Airport", code: "STN" },
  { id: "LTN", name: "Luton Airport", code: "LTN" },
  { id: "LCY", name: "London City Airport", code: "LCY" },
  { id: "MAN", name: "Manchester Airport", code: "MAN" },
  { id: "BHX", name: "Birmingham Airport", code: "BHX" },
  { id: "EDI", name: "Edinburgh Airport", code: "EDI" },
  { id: "GLA", name: "Glasgow Airport", code: "GLA" },
  { id: "BRS", name: "Bristol Airport", code: "BRS" },
  { id: "NCL", name: "Newcastle Airport", code: "NCL" },
  { id: "LPL", name: "Liverpool John Lennon Airport", code: "LPL" },
  { id: "LBA", name: "Leeds Bradford Airport", code: "LBA" },
  { id: "BFS", name: "Belfast International Airport", code: "BFS" },
  { id: "OTHER", name: "Other", code: "Other" },
] as const;

export function airportLabel(id: string) {
  const airport = airports.find((item) => item.id === id);
  if (!airport) return "";
  if (airport.id === "OTHER") return "Other";
  return `${airport.name} (${airport.code})`;
}

export function arrivalAirportLabel(draft: Pick<OnboardingDraft, "airport" | "airportOther">) {
  if (draft.airport === "OTHER") return draft.airportOther.trim() || "Other airport";
  return airportLabel(draft.airport);
}

export const cities = [
  "London",
  "Manchester",
  "Birmingham",
  "Leeds",
  "Liverpool",
  "Nottingham",
  "Leicester",
  "Sheffield",
  "Coventry",
  "Bristol",
  "Reading",
  "Oxford",
  "Cambridge",
  "Milton Keynes",
  "Southampton",
  "Glasgow",
  "Edinburgh",
  "Cardiff",
  "Belfast",
  "Other",
] as const;

export const reasons = [
  { id: "Student", emoji: "🎓", label: "Student" },
  { id: "Skilled Worker", emoji: "💼", label: "Skilled Worker" },
  { id: "Healthcare Worker", emoji: "🩺", label: "Healthcare Worker" },
  { id: "Joining Family", emoji: "👨‍👩‍👧", label: "Joining Family" },
  { id: "Tourist", emoji: "🏖️", label: "Tourist" },
  { id: "Entrepreneur", emoji: "🚀", label: "Entrepreneur" },
  { id: "Graduate Visa", emoji: "📚", label: "Graduate Visa" },
  { id: "Looking for Work", emoji: "🔍", label: "Looking for Work", note: "Where legally permitted" },
  { id: "Other", emoji: "✈️", label: "Other" },
] as const;

export const vehicles = ["Settle S", "Settle L", "Settle XL", "Aissist", "Execu", "Lux", "Van"] as const;

export const accommodationOptions = [
  "Student Accommodation",
  "Hotel",
  "Airbnb",
  "Staying with Family",
  "Staying with Friends",
  "No, I need help finding accommodation",
] as const;

export const serviceOptions = [
  "Airport Pickup",
  "Accommodation",
  "Job Search Guidance",
  "CV Assistance",
  "Open a UK Bank Account",
  "National Insurance Number Guidance",
  "eVisa Guidance",
  "Share Code Guidance",
  "GP Registration",
  "Tax Guidance",
  "Public Transport",
  "Driving Lessons",
  "Personal Assistant",
  "Community Groups",
  "Restaurants",
  "Grocery Stores",
  "Explore the UK",
  "Career Coaching",
  "Utilities Setup",
  "Moving Services",
  "English Language Support",
] as const;

const serviceActions: Record<string, string> = {
  "Airport Pickup": "Airport pickup",
  Accommodation: "Find accommodation",
  "Job Search Guidance": "Review job search guidance",
  "CV Assistance": "Prepare a UK-style CV",
  "Open a UK Bank Account": "Open a bank account",
  "National Insurance Number Guidance": "Apply for a National Insurance number",
  "eVisa Guidance": "Check your eVisa",
  "Share Code Guidance": "Prepare a share code for employers",
  "GP Registration": "Register with a GP",
  "Tax Guidance": "Understand your first tax code",
  "Public Transport": "Learn public transport",
  "Driving Lessons": "Look at driving lessons",
  "Personal Assistant": "Book a personal assistant for week one",
  "Community Groups": "Find community groups",
  Restaurants: "Save nearby restaurants",
  "Grocery Stores": "Find local grocery stores",
  "Explore the UK": "Explore your new city",
  "Career Coaching": "Book career coaching",
  "Utilities Setup": "Set up utilities",
  "Moving Services": "Arrange moving help",
  "English Language Support": "Find English language support",
};

export function destinationLabel(draft: Pick<OnboardingDraft, "city" | "cityOther">) {
  if (draft.city === "Other") return draft.cityOther.trim();
  return draft.city;
}

export function recommendedServices(draft: OnboardingDraft) {
  const next = new Set<string>();
  if (draft.pickup === "yes") next.add("Airport Pickup");
  if (draft.accommodation === "No, I need help finding accommodation") next.add("Accommodation");
  return serviceOptions.filter((service) => next.has(service));
}

export function buildChecklist(draft: OnboardingDraft) {
  const items: string[] = [];
  const add = (item: string) => {
    if (item && !items.includes(item)) items.push(item);
  };

  if (draft.pickup === "yes") add("Airport pickup");
  else if (draft.pickup === "later") add("Decide on airport pickup before you fly");

  if (draft.accommodation === "No, I need help finding accommodation") add("Find accommodation");

  for (const service of draft.services) add(serviceActions[service] ?? service);

  const city = destinationLabel(draft) || "your new city";
  const essentials =
    draft.reason === "Tourist"
      ? ["Learn public transport", "Find local grocery stores", `Explore ${city}`]
      : draft.reason === "Student"
        ? ["Open a bank account", "Register with a GP", "Learn public transport", `Explore ${city}`]
        : draft.reason === "Healthcare Worker" || draft.reason === "Skilled Worker" || draft.reason === "Looking for Work"
          ? ["Open a bank account", "Apply for a National Insurance number", "Register with a GP", "Learn public transport"]
          : ["Open a bank account", "Register with a GP", "Learn public transport", `Explore ${city}`];

  if (items.length < 4) {
    for (const item of essentials) add(item);
  }
  add("Find local grocery stores");
  add(`Explore ${city}`);
  return items.slice(0, 10);
}

export function formatArrival(iso: string) {
  if (!iso) return "";
  const date = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function loadDraft(): OnboardingDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OnboardingDraft>;
    if (typeof parsed.step !== "number") return null;
    return {
      ...emptyDraft,
      ...parsed,
      step: Math.min(Math.max(parsed.step, 0), STEP_COUNT - 1),
      services: Array.isArray(parsed.services) ? parsed.services.filter((item) => typeof item === "string") : [],
      passengers: Number(parsed.passengers) || 1,
      luggage: typeof parsed.luggage === "number" ? parsed.luggage : 1,
      airportOther: typeof parsed.airportOther === "string" ? parsed.airportOther : "",
    };
  } catch {
    return null;
  }
}

export function saveDraft(draft: OnboardingDraft) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
}

export function clearDraft() {
  window.localStorage.removeItem(STORAGE_KEY);
}
