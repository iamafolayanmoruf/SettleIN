const partner = process.env.APP_VARIANT === "partner";

module.exports = {
  expo: {
    name: partner ? "SettlingIN Driver" : "SettlingIN",
    slug: partner ? "settlingin-driver" : "settlingin",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    scheme: partner ? "settlingindriver" : "settlingin",
    userInterfaceStyle: "light",
    splash: {
      backgroundColor: "#0b63f3",
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: partner ? "app.settlingin.driver" : "app.settlingin.user",
      infoPlist: {
        NSLocationWhenInUseUsageDescription: "SettlingIN uses your location to track airport pickups and show the trip map.",
        NSLocationAlwaysAndWhenInUseUsageDescription: "SettlingIN shares the driver location during an active airport pickup.",
        NSCameraUsageDescription: "SettlingIN uses the camera to upload profile and verification photos.",
        NSPhotoLibraryUsageDescription: "SettlingIN uses your photos for profile and verification uploads.",
        NSFaceIDUsageDescription: "SettlingIN uses Face ID to unlock your account on this device.",
        UIBackgroundModes: ["location", "remote-notification"],
      },
    },
    android: {
      package: partner ? "app.settlingin.driver" : "app.settlingin.user",
      adaptiveIcon: {
        backgroundColor: "#0b63f3",
        foregroundImage: "./assets/icon.png",
      },
      permissions: [
        "ACCESS_COARSE_LOCATION",
        "ACCESS_FINE_LOCATION",
        "ACCESS_BACKGROUND_LOCATION",
        "CAMERA",
        "READ_MEDIA_IMAGES",
        "USE_BIOMETRIC",
        "USE_FINGERPRINT",
        "POST_NOTIFICATIONS",
        "FOREGROUND_SERVICE",
        "FOREGROUND_SERVICE_LOCATION",
      ],
    },
    plugins: [
      "expo-secure-store",
      "expo-web-browser",
      [
        "expo-location",
        {
          locationAlwaysAndWhenInUsePermission: "SettlingIN shares location during an active airport pickup.",
          isAndroidBackgroundLocationEnabled: true,
          isAndroidForegroundServiceEnabled: true,
        },
      ],
      [
        "expo-notifications",
        {
          color: "#0b63f3",
        },
      ],
      [
        "expo-image-picker",
        {
          photosPermission: "SettlingIN uses your photos for profile and verification uploads.",
          cameraPermission: "SettlingIN uses the camera to upload profile and verification photos.",
        },
      ],
    ],
    extra: {
      appVariant: partner ? "partner" : "user",
      apiUrl: process.env.EXPO_PUBLIC_API_URL || "https://settle-in-pi.vercel.app",
      supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL || "https://qndzsewotrgreydtxzze.supabase.co",
      supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_lmbNzKMUw4kl8ofg-0dJ9g_d2Q0zxDj",
    },
  },
};
