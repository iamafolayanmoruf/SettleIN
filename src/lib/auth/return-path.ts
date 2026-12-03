const prefixes = ["/airport-pickup", "/assistance", "/accommodation", "/recruitment", "/dashboard", "/get-started", "/admin"];

export function safeReturnPath(value: string | null | undefined) {
  if (!value) return null;
  const path = value.split("?")[0]?.split("#")[0] ?? "";
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\") || path.includes("\0")) return null;
  if (!prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) return null;
  return path;
}
