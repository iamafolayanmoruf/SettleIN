export const localServices = [
  {
    slug: "removals",
    kind: "removals",
    href: "/removals",
    title: "Removals and Relocation Van Services",
    eyebrow: "Removals and relocation",
    lead: "Tell us where you are moving from, where you are moving to, and how many pieces of luggage you are moving. Your request stays Request Pending until SettlingIN confirms it. You pay after that, then you get the driver contact.",
    submitLabel: "Send request",
    received: "Request Pending. SettlingIN will confirm the request before you pay.",
    fields: [
      { key: "city", label: "City", type: "text", required: true },
      { key: "from", label: "Moving from (Collection Address)", type: "text", required: true },
      { key: "to", label: "Moving to (Delivery Address)", type: "text", required: true },
      { key: "luggage", label: "Number of luggage", type: "number", required: true },
      { key: "date", label: "Preferred date", type: "date", required: false },
      { key: "van", label: "Van size", type: "select", required: true, options: ["Small van", "Large van", "Not sure"] },
      { key: "notes", label: "What needs moving", type: "textarea", required: false },
    ],
  },
  {
    slug: "translation",
    kind: "translation",
    href: "/document-translation",
    title: "Document Translation",
    eyebrow: "Document translation",
    lead: "Ask for a translation of the papers you need for work, housing, study, or official appointments.",
    submitLabel: "Request a translation",
    received: "Request received. Support will use this to arrange document translation.",
    fields: [
      { key: "city", label: "City", type: "text", required: true },
      { key: "document", label: "Document type", type: "text", required: true },
      { key: "fromLanguage", label: "Translate from", type: "text", required: true },
      { key: "toLanguage", label: "Translate into", type: "text", required: true },
      { key: "notes", label: "Anything the translator should know", type: "textarea", required: false },
    ],
  },
  {
    slug: "citizenship",
    kind: "citizenship",
    href: "/citizenship-test",
    title: "UK Citizenship & Life in the UK Test Preparation",
    eyebrow: "Citizenship preparation",
    lead: "Ask for help preparing for the Life in the UK test and the citizenship application steps. SettlingIN can help you study and organise the request. It does not decide whether you qualify.",
    submitLabel: "Request preparation help",
    received: "Request received. Support will use this to arrange citizenship and Life in the UK test preparation.",
    fields: [
      { key: "city", label: "City", type: "text", required: true },
      { key: "help", label: "What do you need?", type: "select", required: true, options: ["Life in the UK test preparation", "Citizenship application preparation", "Both"] },
      { key: "date", label: "Preferred date", type: "date", required: false },
      { key: "notes", label: "Anything support should know", type: "textarea", required: false },
    ],
  },
  {
    slug: "cleaning",
    kind: "cleaning",
    href: "/cleaning",
    title: "Cleaning Services",
    eyebrow: "Cleaning services",
    lead: "Book a cleaner for a room, flat, or house. Share the city, the property, and the day you need help.",
    submitLabel: "Request cleaning",
    received: "Request received. Support will use this to arrange cleaning.",
    fields: [
      { key: "city", label: "City", type: "text", required: true },
      { key: "property", label: "Property", type: "select", required: true, options: ["Room", "Flat", "House", "Other"] },
      { key: "date", label: "Preferred date", type: "date", required: false },
      { key: "notes", label: "What needs cleaning", type: "textarea", required: false },
    ],
  },
  {
    slug: "career-transition",
    kind: "career_transition",
    href: "/career-transition",
    title: "Career Transition Support",
    eyebrow: "Career transition",
    lead: "Ask for help changing role, changing sector, or returning to work in the UK. Share your current role and the move you want to make.",
    submitLabel: "Request career support",
    received: "Request received. Support will use this to arrange career transition help.",
    fields: [
      { key: "city", label: "City", type: "text", required: true },
      { key: "currentRole", label: "Current role", type: "text", required: true },
      { key: "targetRole", label: "Role you want", type: "text", required: true },
      { key: "help", label: "What do you need?", type: "select", required: true, options: ["Changing role", "Changing sector", "Returning to work", "Interview preparation", "Other"] },
      { key: "notes", label: "Anything support should know", type: "textarea", required: false },
    ],
  },
] as const;

export type LocalService = (typeof localServices)[number];
export type LocalServiceKind = LocalService["kind"];
export type LocalServiceSlug = LocalService["slug"];

export function localServiceBySlug(slug: string) {
  return localServices.find((service) => service.slug === slug) ?? null;
}

export function localServiceByKind(kind: string) {
  return localServices.find((service) => service.kind === kind) ?? null;
}

export function isLocalServiceKind(kind: string): kind is LocalServiceKind {
  return localServices.some((service) => service.kind === kind);
}
