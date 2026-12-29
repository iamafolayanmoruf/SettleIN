export const airports = [
  ["LHR", "Heathrow"], ["LGW", "Gatwick"], ["STN", "Stansted"], ["LTN", "Luton"], ["LCY", "London City"], ["SEN", "Southend"],
  ["MAN", "Manchester"], ["BHX", "Birmingham"], ["BRS", "Bristol"], ["LPL", "Liverpool"], ["LBA", "Leeds Bradford"], ["EMA", "East Midlands"],
  ["NCL", "Newcastle"], ["EDI", "Edinburgh"], ["GLA", "Glasgow"], ["PIK", "Prestwick"], ["ABZ", "Aberdeen"], ["BFS", "Belfast International"],
  ["BHD", "Belfast City"], ["SOU", "Southampton"], ["CWL", "Cardiff"], ["EXT", "Exeter"], ["BOH", "Bournemouth"], ["NWI", "Norwich"], ["INV", "Inverness"],
] as const;

export const services = [
  { id: "pickup", title: "Airport Pickup", body: "Arrive with ease", tint: "#fff3e5" },
  { id: "accommodation", title: "Accommodation Assistant", body: "Find your place", tint: "#eaf2ff" },
  { id: "job", title: "Job Support", body: "Make your next move", tint: "#e8f8f1" },
  { id: "cv", title: "UK CV Assistant", body: "Put your best foot forward", tint: "#f1ecff" },
  { id: "driving", title: "Driving Lesson Assistant", body: "Theory test and practical lessons", tint: "#eaf2ff" },
  { id: "assistant", title: "SettlingAI", body: "Ask a question", tint: "#f1ecff" },
  { id: "removals", title: "Removals and Relocation Van Services", body: "Book a van for your move", tint: "#eaf2ff" },
  { id: "translation", title: "Document Translation & Explanation", body: "Translate or explain a document", tint: "#f1ecff" },
  { id: "assistance", title: "Personal Assistant", body: "Get tailored support", tint: "#fdeef0" },
  { id: "cleaning", title: "Cleaning Services", body: "Book a cleaner", tint: "#e8f8f1" },
  { id: "it", title: "Remote IT Support & Device Assistance", body: "Remote help for your devices", tint: "#eaf2ff" },
  { id: "career-transition", title: "Career Transition Support", body: "Change role or return to work", tint: "#e8f8f1" },
  { id: "skills", title: "Skills Development & Learn a New Skill", body: "Plan a new skill or career", tint: "#f1ecff" },
  { id: "sponsorship", title: "Sponsorship Update", body: "Premium job sponsorship updates", tint: "#eaf2ff" },
  { id: "citizenship", title: "UK Citizenship & Life in the UK Test Preparation", body: "Prepare for the test", tint: "#fff3e5" },
] as const;

export const guides = [
  { slug: "renting-a-home", title: "Accommodation Guide", body: "Find a place that feels like home" },
  { slug: "opening-a-bank-account", title: "Banking Guide", body: "Set up and manage your money" },
  { slug: "tax-code", title: "Tax Guide", body: "Understand the essentials" },
  { slug: "driving-in-the-uk", title: "Driving Guide", body: "Get ready for UK roads" },
  { slug: "buses-and-trains", title: "Transport Guide", body: "Travel with confidence" },
  { slug: "groceries", title: "Grocery Guide", body: "Make your first shop easier" },
  { slug: "bills-and-council-tax", title: "Utilities", body: "Set up your home" },
  { slug: "career-growth", title: "Career Growth", body: "Build your future at work" },
  { slug: "first-fortnight", title: "Your first fortnight", body: "What to do in the first 14 days" },
  { slug: "register-with-a-gp", title: "Register with a GP", body: "Get NHS care in place" },
  { slug: "essential-documents", title: "Essential documents", body: "Keep the papers you will be asked for" },
  { slug: "finding-work", title: "Finding work", body: "Start the UK job search" },
];

export const localFields: Record<string, { key: string; label: string; options?: string[] }[]> = {
  removals: [
    { key: "city", label: "City" },
    { key: "from", label: "Moving from" },
    { key: "to", label: "Moving to" },
    { key: "luggage", label: "Number of luggage" },
    { key: "date", label: "Preferred date" },
    { key: "van", label: "Van size", options: ["Small van", "Large van", "Not sure"] },
    { key: "notes", label: "What needs moving" },
  ],
  translation: [
    { key: "city", label: "City" },
    { key: "document", label: "Document type" },
    { key: "fromLanguage", label: "Translate from" },
    { key: "toLanguage", label: "Translate into" },
    { key: "notes", label: "Anything the translator should know" },
  ],
  citizenship: [
    { key: "city", label: "City" },
    { key: "help", label: "What do you need?", options: ["Life in the UK test preparation", "Citizenship application preparation", "Both"] },
    { key: "date", label: "Preferred date" },
    { key: "notes", label: "Anything support should know" },
  ],
  cleaning: [
    { key: "city", label: "City" },
    { key: "property", label: "Property", options: ["Room", "Flat", "House", "Other"] },
    { key: "date", label: "Preferred date" },
    { key: "notes", label: "What needs cleaning" },
  ],
  "career-transition": [
    { key: "city", label: "City" },
    { key: "currentRole", label: "Current role" },
    { key: "targetRole", label: "Role you want" },
    { key: "help", label: "What do you need?", options: ["Changing role", "Changing sector", "Returning to work", "Interview preparation", "Other"] },
    { key: "notes", label: "Anything support should know" },
  ],
};
