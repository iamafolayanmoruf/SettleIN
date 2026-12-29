import { API_URL, APP_VARIANT } from "./config";
import { accessToken } from "./session";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await accessToken();
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("X-SettlingIn-Client", "mobile");
  headers.set("X-SettlingIn-App", APP_VARIANT);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && typeof init.body === "string" && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(`${API_URL}${path}`, { ...init, headers });
  const body = (await response.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!response.ok) throw new ApiError(body?.message || "That request could not be completed.", response.status);
  return (body ?? {}) as T;
}

export function money(pence: number) {
  return `£${(pence / 100).toFixed(2)}`;
}
