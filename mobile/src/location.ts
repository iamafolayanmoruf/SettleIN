import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { api } from "./api";

export const TRIP_LOCATION_TASK = "settlingin-trip-location";

TaskManager.defineTask(TRIP_LOCATION_TASK, async ({ data, error }) => {
  if (error || !data) return;
  const locations = (data as { locations?: Location.LocationObject[] }).locations ?? [];
  const latest = locations[locations.length - 1];
  const jobId = await LocationTaskStore.jobId();
  if (!latest || !jobId) return;
  await api("/api/partner/trip-location", {
    method: "POST",
    body: JSON.stringify({
      id: jobId,
      latitude: latest.coords.latitude,
      longitude: latest.coords.longitude,
      speed: latest.coords.speed,
      accuracy: latest.coords.accuracy,
      heading: latest.coords.heading,
    }),
  }).catch(() => undefined);
});

const JOB_KEY = "settlingin.activeTrip";

export const LocationTaskStore = {
  async setJob(id: string) {
    const SecureStore = await import("expo-secure-store");
    await SecureStore.setItemAsync(JOB_KEY, id);
  },
  async jobId() {
    const SecureStore = await import("expo-secure-store");
    return (await SecureStore.getItemAsync(JOB_KEY)) ?? "";
  },
  async clear() {
    const SecureStore = await import("expo-secure-store");
    await SecureStore.deleteItemAsync(JOB_KEY).catch(() => undefined);
  },
};

export async function currentFix() {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== "granted") throw new Error("Turn on location to continue this trip.");
  const fix = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  return {
    latitude: fix.coords.latitude,
    longitude: fix.coords.longitude,
    speed: fix.coords.speed,
    accuracy: fix.coords.accuracy,
    heading: fix.coords.heading,
  };
}

export async function startTripTracking(jobId: string) {
  await LocationTaskStore.setJob(jobId);
  const background = await Location.requestBackgroundPermissionsAsync();
  if (background.status !== "granted") return;
  const started = await Location.hasStartedLocationUpdatesAsync(TRIP_LOCATION_TASK);
  if (started) return;
  await Location.startLocationUpdatesAsync(TRIP_LOCATION_TASK, {
    accuracy: Location.Accuracy.Balanced,
    timeInterval: 15000,
    distanceInterval: 40,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: "SettlingIN trip",
      notificationBody: "Sharing your location for the active airport pickup.",
    },
  });
}

export async function stopTripTracking() {
  const started = await Location.hasStartedLocationUpdatesAsync(TRIP_LOCATION_TASK).catch(() => false);
  if (started) await Location.stopLocationUpdatesAsync(TRIP_LOCATION_TASK);
  await LocationTaskStore.clear();
}
