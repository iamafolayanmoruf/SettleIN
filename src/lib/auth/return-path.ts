const prefixes = ["/airport-pickup", "/assistance", "/accommodation", "/recruitment", "/dashboard", "/get-started", "/admin", "/uk-cv-assistant", "/document-translation", "/cleaning", "/remote-it-support", "/remote-software-engineer", "/pay"];

export function safeReturnPath(value: string | null | undefined) {
  if (!value) return null;
  const path = value.split("?")[0]?.split("#")[0] ?? "";
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\") || path.includes("\0")) return null;
  if (!prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) return null;
  const query = value.includes("?") ? value.slice(value.indexOf("?") + 1).split("#")[0] ?? "" : "";
  if (!query) return path;
  if (!/^[a-z0-9._~!$&'()*+,;=:@/?-]*$/i.test(query)) return path;
  return `${path}?${query}`;
}
