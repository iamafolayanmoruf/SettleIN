import type { RecruitmentSearchInput } from "./schema";

export type CareerSearch = RecruitmentSearchInput & {
  id: string;
  createdAt: string;
};

export type SavedAgency = {
  id: string;
  name: string;
  detail: string;
  website: string;
  phone: string;
  savedAt: string;
};

export type CareerActivity = {
  searches: CareerSearch[];
  saved: SavedAgency[];
  matches?: Record<string, string>;
};

const empty: CareerActivity = { searches: [], saved: [] };

function key(email: string) {
  return `settlingin-career:${email.toLowerCase()}`;
}

export function readCareerActivity(email: string): CareerActivity {
  if (typeof window === "undefined") return empty;
  try {
    const parsed = JSON.parse(localStorage.getItem(key(email)) || "") as CareerActivity;
    return {
      searches: Array.isArray(parsed.searches) ? parsed.searches : [],
      saved: Array.isArray(parsed.saved) ? parsed.saved : [],
    };
  } catch {
    return empty;
  }
}

export function writeCareerActivity(email: string, activity: CareerActivity) {
  const next = {
    searches: activity.searches.slice(0, 20),
    saved: activity.saved.slice(0, 40),
  };
  localStorage.setItem(key(email), JSON.stringify(next));
  void fetch("/api/recruitment/activity", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(next),
  }).catch(() => undefined);
  return next;
}

export async function loadCareerActivity(email: string) {
  const local = readCareerActivity(email);
  const response = await fetch("/api/recruitment/activity").catch(() => null);
  if (!response?.ok) return local;
  const body = (await response.json().catch(() => null)) as CareerActivity | null;
  if (!body) return local;
  const merged = {
    searches: body.searches?.length ? body.searches : local.searches,
    saved: body.saved?.length ? body.saved : local.saved,
    matches: body.matches ?? local.matches ?? {},
  };
  localStorage.setItem(key(email), JSON.stringify(merged));
  return merged;
}
