import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config";

const memory = new Map<string, string>();

const storage = {
  async getItem(key: string) {
    try {
      return (await SecureStore.getItemAsync(key)) ?? (await AsyncStorage.getItem(key));
    } catch {
      return memory.get(key) ?? (await AsyncStorage.getItem(key));
    }
  },
  async setItem(key: string, value: string) {
    memory.set(key, value);
    try {
      await SecureStore.setItemAsync(key, value);
    } catch {
      await AsyncStorage.setItem(key, value);
    }
  },
  async removeItem(key: string) {
    memory.delete(key);
    await SecureStore.deleteItemAsync(key).catch(() => undefined);
    await AsyncStorage.removeItem(key);
  },
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});

export async function accessToken() {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? "";
}
