export const permissions = [
  "users",
  "partners",
  "verification",
  "bookings",
  "articles",
  "assistant",
  "broadcasts",
  "payments",
  "analytics",
  "support",
  "reports",
  "roles",
  "settings",
  "audit",
] as const;

export type Permission = (typeof permissions)[number];

export const permissionLabels: Record<Permission, string> = {
  users: "Users",
  partners: "Partners",
  verification: "Partner verification",
  bookings: "Bookings and requests",
  articles: "Guides and services",
  assistant: "SettlingAI",
  broadcasts: "Messages",
  payments: "Payments and pricing",
  analytics: "Analytics",
  support: "Support",
  reports: "Reports and reviews",
  roles: "Roles",
  settings: "Settings",
  audit: "Audit logs",
};

export const roles = [
  { id: "super", label: "Super Admin" },
  { id: "operations", label: "Operations Manager" },
  { id: "support-manager", label: "Support Manager" },
  { id: "support", label: "Customer Support" },
  { id: "partners", label: "Partner Manager" },
  { id: "finance", label: "Finance Manager" },
  { id: "content", label: "Content Manager" },
  { id: "marketing", label: "Marketing Manager" },
  { id: "moderator", label: "Moderator" },
  { id: "readonly", label: "Read-Only Admin" },
] as const;

export function roleTitle(role: string) {
  return roles.find((item) => item.id === role)?.label ?? role;
}

const grants: Record<string, Permission[]> = {
  super: [...permissions],
  operations: ["users", "partners", "verification", "bookings", "support", "reports"],
  "support-manager": ["users", "support", "reports", "broadcasts"],
  support: ["support", "reports"],
  partners: ["partners", "verification", "bookings"],
  finance: ["payments", "analytics"],
  content: ["articles", "assistant"],
  marketing: ["broadcasts", "analytics", "articles"],
  moderator: ["reports", "articles"],
  readonly: ["analytics", "audit"],
};

const sectionPermission: Record<string, Permission | null> = {
  users: "users",
  partners: "partners",
  verification: "verification",
  bookings: "bookings",
  jobs: "bookings",
  driving: "bookings",
  assistance: "bookings",
  removals: "bookings",
  translation: "bookings",
  citizenship: "bookings",
  cleaning: "bookings",
  "remote-software": "bookings",
  "remote-it-support": "bookings",
  "sponsorship-update": "bookings",
  "career-transition": "bookings",
  skills: "bookings",
  cv: "bookings",
  "cv-payments": "payments",
  "support-team": "bookings",
  guides: "articles",
  assistant: "assistant",
  messages: "broadcasts",
  reviews: "reports",
  payments: "payments",
  analytics: "analytics",
  reports: "reports",
  support: "support",
  settings: "settings",
  roles: "roles",
  audit: "audit",
};

const pathPermission: { prefix: string; permission: Permission }[] = [
  { prefix: "/admin/users", permission: "users" },
  { prefix: "/admin/partners", permission: "partners" },
  { prefix: "/admin/verification", permission: "verification" },
  { prefix: "/admin/bookings", permission: "bookings" },
  { prefix: "/admin/accommodation", permission: "bookings" },
  { prefix: "/admin/jobs", permission: "bookings" },
  { prefix: "/admin/pickups", permission: "bookings" },
  { prefix: "/admin/live-trips", permission: "bookings" },
  { prefix: "/admin/driving", permission: "bookings" },
  { prefix: "/admin/assistance", permission: "bookings" },
  { prefix: "/admin/removals", permission: "bookings" },
  { prefix: "/admin/translation", permission: "bookings" },
  { prefix: "/admin/citizenship", permission: "bookings" },
  { prefix: "/admin/cleaning", permission: "bookings" },
  { prefix: "/admin/remote-software", permission: "bookings" },
  { prefix: "/admin/remote-it-support", permission: "bookings" },
  { prefix: "/admin/sponsorship-update", permission: "bookings" },
  { prefix: "/admin/career-transition", permission: "bookings" },
  { prefix: "/admin/skills", permission: "bookings" },
  { prefix: "/admin/cv", permission: "bookings" },
  { prefix: "/admin/cv-payments", permission: "payments" },
  { prefix: "/admin/support-team", permission: "bookings" },
  { prefix: "/admin/pricing", permission: "payments" },
  { prefix: "/admin/guides", permission: "articles" },
  { prefix: "/admin/knowledge", permission: "articles" },
  { prefix: "/admin/assistant", permission: "assistant" },
  { prefix: "/admin/messages", permission: "broadcasts" },
  { prefix: "/admin/message-centre", permission: "broadcasts" },
  { prefix: "/admin/reviews", permission: "reports" },
  { prefix: "/admin/payments", permission: "payments" },
  { prefix: "/admin/payouts", permission: "payments" },
  { prefix: "/admin/analytics", permission: "analytics" },
  { prefix: "/admin/reports", permission: "reports" },
  { prefix: "/admin/support", permission: "support" },
  { prefix: "/admin/settings", permission: "settings" },
  { prefix: "/admin/roles", permission: "roles" },
  { prefix: "/admin/audit", permission: "audit" },
];

export type AdminAccess = {
  admin: boolean;
  email: string;
  role: string;
  roleLabel: string;
  super: boolean;
  permissions: Permission[];
};

export function grantsFor(role: string): Permission[] {
  return grants[role] ?? [];
}

export function canSection(section: string, allowed: Permission[]) {
  const required = sectionPermission[section];
  if (!required) return true;
  return allowed.includes(required);
}

export function canPath(path: string, allowed: Permission[]) {
  const match = pathPermission.find((item) => path === item.prefix || path.startsWith(`${item.prefix}/`));
  if (!match) return true;
  return allowed.includes(match.permission);
}
