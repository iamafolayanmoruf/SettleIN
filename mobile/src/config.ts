import Constants from "expo-constants";

const extra = Constants.expoConfig?.extra ?? {};

export const APP_VARIANT = extra.appVariant === "partner" ? "partner" : "user";
export const API_URL = String(extra.apiUrl || "https://settle-in-pi.vercel.app").replace(/\/$/, "");
export const SUPABASE_URL = String(extra.supabaseUrl || "");
export const SUPABASE_ANON_KEY = String(extra.supabaseAnonKey || "");
export const SITE_URL = API_URL;
