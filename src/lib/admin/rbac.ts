export const coarsePermissions = [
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

export const granularPermissions = [
  "users.view",
  "users.create",
  "users.edit",
  "users.delete",
  "users.suspend",
  "users.ban",
  "users.reset_password",
  "users.change_email",
  "partners.view",
  "partners.approve",
  "partners.assign_drivers",
  "partners.suspend",
  "partners.ban",
  "partners.verify",
  "partners.badge",
  "pickup.view",
  "pickup.assign",
  "pickup.reassign",
  "pickup.cancel",
  "pickup.tracking",
  "pickup.locations",
  "payments.view",
  "payments.refund",
  "payments.revenue",
  "payments.payouts",
  "payments.export",
  "messages.send",
  "messages.announce",
  "messages.broadcast",
  "support.view",
  "support.reply",
  "support.close",
  "reports.view",
  "reports.export",
  "reports.analytics",
  "settings.view",
  "settings.edit",
  "settings.roles",
  "settings.permissions",
  "content.view",
  "content.edit",
  "assistant.view",
  "assistant.edit",
  "audit.view",
] as const;

export const permissions = [...coarsePermissions, ...granularPermissions] as const;

export type CoarsePermission = (typeof coarsePermissions)[number];
export type GranularPermission = (typeof granularPermissions)[number];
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
  "users.view": "View Users",
  "users.create": "Create Users",
  "users.edit": "Edit Users",
  "users.delete": "Delete Users",
  "users.suspend": "Suspend Users",
  "users.ban": "Ban Users",
  "users.reset_password": "Reset User Passwords",
  "users.change_email": "Change User Email",
  "partners.view": "View Partners",
  "partners.approve": "Approve Partners",
  "partners.assign_drivers": "Assign Drivers",
  "partners.suspend": "Suspend Partners",
  "partners.ban": "Ban Partners",
  "partners.verify": "Verify Partners",
  "partners.badge": "Award Verified Partner Badge",
  "pickup.view": "View Airport Pickup Requests",
  "pickup.assign": "Assign Drivers",
  "pickup.reassign": "Reassign Drivers",
  "pickup.cancel": "Cancel Bookings",
  "pickup.tracking": "View Trip Tracking",
  "pickup.locations": "View Driver Locations",
  "payments.view": "View Payments",
  "payments.refund": "Process Refunds",
  "payments.revenue": "View Revenue",
  "payments.payouts": "Manage Payouts",
  "payments.export": "Export Financial Reports",
  "messages.send": "Send Messages",
  "messages.announce": "Create Announcements",
  "messages.broadcast": "Send Broadcast Notifications",
  "support.view": "View Tickets",
  "support.reply": "Reply to Tickets",
  "support.close": "Close Tickets",
  "reports.view": "View Reports",
  "reports.export": "Export Reports",
  "reports.analytics": "View Analytics",
  "settings.view": "View Settings",
  "settings.edit": "Edit Settings",
  "settings.roles": "Manage Admin Roles",
  "settings.permissions": "Manage Permissions",
  "content.view": "View Guides",
  "content.edit": "Edit Guides",
  "assistant.view": "View SettlingAI",
  "assistant.edit": "Edit SettlingAI",
  "audit.view": "View Admin Logs",
};

export const permissionGroups: { title: string; items: GranularPermission[] }[] = [
  { title: "User Management", items: ["users.view", "users.create", "users.edit", "users.delete", "users.suspend", "users.ban", "users.reset_password", "users.change_email"] },
  { title: "Partner Management", items: ["partners.view", "partners.approve", "partners.assign_drivers", "partners.suspend", "partners.ban", "partners.verify", "partners.badge"] },
  { title: "Airport Pickup", items: ["pickup.view", "pickup.assign", "pickup.reassign", "pickup.cancel", "pickup.tracking", "pickup.locations"] },
  { title: "Payments & Finance", items: ["payments.view", "payments.refund", "payments.revenue", "payments.payouts", "payments.export"] },
  { title: "Messaging", items: ["messages.send", "messages.announce", "messages.broadcast"] },
  { title: "Support", items: ["support.view", "support.reply", "support.close"] },
  { title: "Reports", items: ["reports.view", "reports.export", "reports.analytics"] },
  { title: "Content", items: ["content.view", "content.edit", "assistant.view", "assistant.edit"] },
  { title: "Settings", items: ["settings.view", "settings.edit", "settings.roles", "settings.permissions", "audit.view"] },
];

export const roles = [
  { id: "super", label: "Super Admin" },
  { id: "operations", label: "Operations Admin" },
  { id: "support", label: "Customer Support Admin" },
  { id: "finance", label: "Finance Admin" },
  { id: "partners", label: "Partner Management Admin" },
  { id: "content", label: "Content Admin" },
  { id: "marketing", label: "Marketing Admin" },
  { id: "support-manager", label: "Support Manager" },
  { id: "moderator", label: "Moderator" },
  { id: "readonly", label: "Read-Only Admin" },
] as const;

export type RoleDefinition = {
  id: string;
  label: string;
  description: string;
  builtIn: boolean;
  permissions: GranularPermission[];
};

const allGranular = [...granularPermissions];

export const builtInRoles: RoleDefinition[] = [
  { id: "super", label: "Super Admin", description: "Unrestricted access to the whole platform.", builtIn: true, permissions: allGranular },
  { id: "operations", label: "Operations Admin", description: "Users, partners, airport pickup, and day-to-day operations.", builtIn: true, permissions: ["users.view", "users.edit", "users.suspend", "partners.view", "partners.approve", "partners.assign_drivers", "pickup.view", "pickup.assign", "pickup.reassign", "pickup.cancel", "pickup.tracking", "pickup.locations", "support.view", "support.reply", "reports.view"] },
  { id: "support", label: "Customer Support Admin", description: "Tickets, member messages, and support follow-up.", builtIn: true, permissions: ["users.view", "messages.send", "support.view", "support.reply", "support.close", "reports.view"] },
  { id: "finance", label: "Finance Admin", description: "Payments, refunds, revenue, payouts, and financial reports.", builtIn: true, permissions: ["payments.view", "payments.refund", "payments.revenue", "payments.payouts", "payments.export", "reports.view", "reports.export", "reports.analytics"] },
  { id: "partners", label: "Partner Management Admin", description: "Partner applications, verification, badges, and driver assignment.", builtIn: true, permissions: ["partners.view", "partners.approve", "partners.assign_drivers", "partners.suspend", "partners.ban", "partners.verify", "partners.badge", "pickup.view", "pickup.assign", "pickup.reassign", "users.view"] },
  { id: "content", label: "Content Admin", description: "Guides, SettlingAI, and published content.", builtIn: true, permissions: ["content.view", "content.edit", "assistant.view", "assistant.edit"] },
  { id: "marketing", label: "Marketing Admin", description: "Announcements, broadcasts, and marketing analytics.", builtIn: true, permissions: ["messages.send", "messages.announce", "messages.broadcast", "reports.analytics", "content.view"] },
  { id: "support-manager", label: "Support Manager", description: "Support tickets, member lookup, and announcements.", builtIn: true, permissions: ["users.view", "users.edit", "support.view", "support.reply", "support.close", "messages.send", "messages.announce", "reports.view"] },
  { id: "moderator", label: "Moderator", description: "Reports, reviews, and published guides.", builtIn: true, permissions: ["reports.view", "content.view", "content.edit"] },
  { id: "readonly", label: "Read-Only Admin", description: "Analytics and admin logs.", builtIn: true, permissions: ["reports.analytics", "audit.view"] },
];

const groupMembers: Record<CoarsePermission, GranularPermission[]> = {
  users: ["users.view", "users.create", "users.edit", "users.delete", "users.suspend", "users.ban", "users.reset_password", "users.change_email"],
  partners: ["partners.view", "partners.approve", "partners.assign_drivers", "partners.suspend", "partners.ban", "partners.verify", "partners.badge"],
  verification: ["partners.approve", "partners.verify", "partners.badge"],
  bookings: ["pickup.view", "pickup.assign", "pickup.reassign", "pickup.cancel", "pickup.tracking", "pickup.locations"],
  articles: ["content.view", "content.edit"],
  assistant: ["assistant.view", "assistant.edit"],
  broadcasts: ["messages.send", "messages.announce", "messages.broadcast"],
  payments: ["payments.view", "payments.refund", "payments.revenue", "payments.payouts", "payments.export"],
  analytics: ["reports.analytics"],
  support: ["support.view", "support.reply", "support.close"],
  reports: ["reports.view", "reports.export"],
  roles: ["settings.roles", "settings.permissions"],
  settings: ["settings.view", "settings.edit"],
  audit: ["audit.view"],
};

const known = new Set<string>(permissions);

export function roleTitle(role: string, catalog: readonly { id: string; label: string }[] = roles) {
  return catalog.find((item) => item.id === role)?.label ?? role;
}

export function isGranularPermission(value: string): value is GranularPermission {
  return (granularPermissions as readonly string[]).includes(value);
}

export function cleanPermissions(values: unknown): GranularPermission[] {
  if (!Array.isArray(values)) return [];
  return [...new Set(values.filter((item): item is GranularPermission => typeof item === "string" && isGranularPermission(item)))];
}

export function expandPermissions(values: readonly string[]): Permission[] {
  if (values.includes("*") || values.includes("super")) return [...permissions];
  const granted = new Set<Permission>();
  for (const value of values) {
    if (!known.has(value)) continue;
    granted.add(value as Permission);
    if ((coarsePermissions as readonly string[]).includes(value)) {
      for (const item of groupMembers[value as CoarsePermission]) granted.add(item);
    }
  }
  for (const coarse of coarsePermissions) {
    if (groupMembers[coarse].some((item) => granted.has(item))) granted.add(coarse);
  }
  return [...granted];
}

export function grantsFor(role: string): Permission[] {
  const found = builtInRoles.find((item) => item.id === role);
  return expandPermissions(found?.permissions ?? []);
}

export function hasPermission(allowed: readonly string[], needed: string | readonly string[]) {
  const required = Array.isArray(needed) ? needed : [needed];
  const expanded = new Set(expandPermissions(allowed));
  return required.some((item) => expanded.has(item as Permission));
}

const sectionPermission: Record<string, Permission | null> = {
  users: "users.view",
  partners: "partners.view",
  verification: "partners.approve",
  bookings: "pickup.view",
  jobs: "pickup.view",
  driving: "pickup.view",
  assistance: "pickup.view",
  removals: "pickup.view",
  translation: "pickup.view",
  citizenship: "pickup.view",
  cleaning: "pickup.view",
  "remote-software": "pickup.view",
  "remote-it-support": "pickup.view",
  "sponsorship-update": "pickup.view",
  "career-transition": "pickup.view",
  skills: "pickup.view",
  cv: "pickup.view",
  "cv-payments": "payments.view",
  "support-team": "support.view",
  guides: "content.view",
  assistant: "assistant.view",
  messages: "support.view",
  reviews: "reports.view",
  payments: "payments.view",
  analytics: "reports.analytics",
  reports: "reports.view",
  support: "support.view",
  settings: "settings.view",
  roles: "settings.roles",
  audit: "audit.view",
};

const pathPermission: { prefix: string; permission: Permission }[] = [
  { prefix: "/admin/users", permission: "users.view" },
  { prefix: "/admin/partners", permission: "partners.view" },
  { prefix: "/admin/verification", permission: "partners.approve" },
  { prefix: "/admin/bookings", permission: "pickup.view" },
  { prefix: "/admin/accommodation", permission: "pickup.view" },
  { prefix: "/admin/jobs", permission: "pickup.view" },
  { prefix: "/admin/pickups", permission: "pickup.view" },
  { prefix: "/admin/live-trips", permission: "pickup.tracking" },
  { prefix: "/admin/driving", permission: "pickup.view" },
  { prefix: "/admin/assistance", permission: "pickup.view" },
  { prefix: "/admin/removals", permission: "pickup.view" },
  { prefix: "/admin/translation", permission: "pickup.view" },
  { prefix: "/admin/citizenship", permission: "pickup.view" },
  { prefix: "/admin/cleaning", permission: "pickup.view" },
  { prefix: "/admin/remote-software", permission: "pickup.view" },
  { prefix: "/admin/remote-it-support", permission: "pickup.view" },
  { prefix: "/admin/sponsorship-update", permission: "pickup.view" },
  { prefix: "/admin/career-transition", permission: "pickup.view" },
  { prefix: "/admin/skills", permission: "pickup.view" },
  { prefix: "/admin/cv", permission: "pickup.view" },
  { prefix: "/admin/cv-payments", permission: "payments.view" },
  { prefix: "/admin/support-team", permission: "support.view" },
  { prefix: "/admin/pricing", permission: "payments.view" },
  { prefix: "/admin/guides", permission: "content.view" },
  { prefix: "/admin/knowledge", permission: "content.view" },
  { prefix: "/admin/assistant", permission: "assistant.view" },
  { prefix: "/admin/messages", permission: "support.view" },
  { prefix: "/admin/message-centre", permission: "messages.send" },
  { prefix: "/admin/notifications", permission: "messages.announce" },
  { prefix: "/admin/reviews", permission: "reports.view" },
  { prefix: "/admin/payments", permission: "payments.view" },
  { prefix: "/admin/payouts", permission: "payments.payouts" },
  { prefix: "/admin/analytics", permission: "reports.analytics" },
  { prefix: "/admin/reports", permission: "reports.view" },
  { prefix: "/admin/support", permission: "support.view" },
  { prefix: "/admin/settings", permission: "settings.view" },
  { prefix: "/admin/roles", permission: "settings.roles" },
  { prefix: "/admin/audit", permission: "audit.view" },
];

export type AdminAccess = {
  admin: boolean;
  email: string;
  role: string;
  roleLabel: string;
  super: boolean;
  permissions: Permission[];
};

export function canSection(section: string, allowed: readonly string[]) {
  const required = sectionPermission[section];
  if (!required) return true;
  if (section === "verification") return hasPermission(allowed, ["partners.approve", "partners.verify", "verification"]);
  if (section === "roles") return hasPermission(allowed, ["settings.roles", "roles"]);
  return hasPermission(allowed, required);
}

export function canPath(path: string, allowed: readonly string[]) {
  if (path === "/admin" || path === "/admin/profile" || path === "/admin/search") return true;
  const match = pathPermission.find((item) => path === item.prefix || path.startsWith(`${item.prefix}/`));
  if (!match) return false;
  if (match.prefix === "/admin/live-trips") return hasPermission(allowed, ["pickup.tracking", "pickup.locations"]);
  if (match.prefix === "/admin/verification") return hasPermission(allowed, ["partners.approve", "partners.verify", "verification"]);
  if (match.prefix === "/admin/roles") return hasPermission(allowed, ["settings.roles", "roles"]);
  if (match.prefix === "/admin/message-centre") return hasPermission(allowed, ["messages.send", "messages.announce", "messages.broadcast", "broadcasts"]);
  if (match.prefix === "/admin/notifications") return hasPermission(allowed, ["messages.announce", "messages.broadcast", "support.view", "broadcasts"]);
  return hasPermission(allowed, match.permission);
}
