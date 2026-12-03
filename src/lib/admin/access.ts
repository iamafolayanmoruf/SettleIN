const platformAdmins = new Set(["insettle7@gmail.com"]);

export function isPlatformAdminEmail(email: string | null | undefined) {
  return platformAdmins.has(email?.trim().toLowerCase() ?? "");
}
