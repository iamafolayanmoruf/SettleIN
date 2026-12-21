export type JobMatch = {
  id: string;
  kind: "agency" | "company";
  name: string;
  place: string;
  address: string;
  phone: string;
  website: string;
  note: string;
};

export function parseJobMatches(value: string | undefined) {
  if (!value?.trim()) return [] as JobMatch[];
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const row = item as Record<string, unknown>;
      const name = String(row.name ?? "").trim();
      if (!name) return [];
      return [{
        id: String(row.id ?? name),
        kind: row.kind === "company" ? "company" as const : "agency" as const,
        name: name.slice(0, 120),
        place: String(row.place ?? "").trim().slice(0, 160),
        address: String(row.address ?? row.place ?? "").trim().slice(0, 240),
        phone: String(row.phone ?? "").trim().slice(0, 40),
        website: String(row.website ?? "").trim().slice(0, 300),
        note: String(row.note ?? "").trim().slice(0, 400),
      }];
    });
  } catch {
    return [];
  }
}

export function cleanJobMatches(value: unknown) {
  if (!Array.isArray(value)) return [] as JobMatch[];
  return parseJobMatches(JSON.stringify(value)).slice(0, 12);
}
