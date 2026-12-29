import { StatusBar } from "expo-status-bar";
import * as Linking from "expo-linking";
import * as LocalAuthentication from "expo-local-authentication";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { WebView, type WebViewNavigation } from "react-native-webview";
import { APP_VARIANT, SITE_URL } from "./src/config";
import { startTripTracking, stopTripTracking } from "./src/location";
import { supabase } from "./src/session";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: true, shouldShowBanner: true, shouldShowList: true }),
});

const HOME = APP_VARIANT === "partner" ? `${SITE_URL}/dashboard` : `${SITE_URL}/`;
const BIOMETRIC_KEY = "settlingin.biometric";

const BRIDGE = `
(function () {
  if (window.__settlinginBridge) return true;
  window.__settlinginBridge = true;
  function readSession() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i) || "";
        if (key.indexOf("auth-token") === -1) continue;
        var parsed = JSON.parse(localStorage.getItem(key) || "null");
        var session = parsed && (parsed.access_token ? parsed : parsed.currentSession);
        if (session && session.access_token) return { access_token: session.access_token, refresh_token: session.refresh_token || "" };
      }
    } catch (e) {}
    try {
      var parts = document.cookie.split("; ");
      var chunks = [];
      for (var c = 0; c < parts.length; c++) {
        var eq = parts[c].indexOf("=");
        var name = parts[c].slice(0, eq);
        if (name.indexOf("auth-token") === -1) continue;
        chunks.push({ name: name, value: decodeURIComponent(parts[c].slice(eq + 1)) });
      }
      chunks.sort(function (a, b) { return a.name.localeCompare(b.name); });
      var raw = chunks.map(function (chunk) { return chunk.value; }).join("");
      if (raw.indexOf("base64-") === 0) raw = atob(raw.slice(7).replace(/-/g, "+").replace(/_/g, "/"));
      var cookieSession = JSON.parse(raw);
      if (cookieSession && cookieSession.access_token) return { access_token: cookieSession.access_token, refresh_token: cookieSession.refresh_token || "" };
    } catch (e) {}
    return null;
  }
  function report() {
    var session = readSession();
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: "page", path: location.pathname + location.search, session: session }));
  }
  report();
  setInterval(report, 8000);
  window.addEventListener("focus", report);
  true;
})();
true;
`;

function paymentPath(url: string) {
  const parsed = Linking.parse(url);
  const booking = typeof parsed.queryParams?.booking === "string" ? parsed.queryParams.booking : "";
  if (booking) return `${SITE_URL}/airport-pickup/confirmation/${booking}`;
  return `${SITE_URL}/dashboard/payments`;
}

function external(url: string) {
  return /^(tel:|mailto:|sms:|geo:|maps:|comgooglemaps:|google.navigation:)/i.test(url);
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Shell />
    </SafeAreaProvider>
  );
}

function Shell() {
  const web = useRef<WebView<object>>(null);
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [uri, setUri] = useState(HOME);
  const [canGoBack, setCanGoBack] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const pushToken = useRef("");
  const signedIn = useRef(false);

  useEffect(() => {
    SecureStore.getItemAsync(BIOMETRIC_KEY).then(async (value) => {
      if (value === "on") {
        const hardware = await LocalAuthentication.hasHardwareAsync();
        if (hardware) {
          const result = await LocalAuthentication.authenticateAsync({ promptMessage: "Unlock SettlingIN" });
          if (!result.success) setLocked(true);
        }
      }
    }).catch(() => undefined).finally(() => setReady(true));
    const sub = Linking.addEventListener("url", ({ url }) => {
      if (url.includes("payment")) {
        const next = paymentPath(url);
        setUri(next);
        web.current?.injectJavaScript(`window.location.href = ${JSON.stringify(next)}; true;`);
      }
    });
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!canGoBack) return false;
      web.current?.goBack();
      return true;
    });
    return () => {
      sub.remove();
      back.remove();
    };
  }, [canGoBack]);

  async function enableDeviceFeatures() {
    const permission = await Notifications.requestPermissionsAsync();
    if (permission.status === "granted") {
      pushToken.current = (await Notifications.getExpoPushTokenAsync()).data;
      web.current?.injectJavaScript(`
        fetch("/api/mobile/push", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json", "X-SettlingIn-Client": "mobile" },
          body: JSON.stringify({ token: ${JSON.stringify(pushToken.current)}, platform: ${JSON.stringify(Platform.OS)}, app: ${JSON.stringify(APP_VARIANT)} })
        }).catch(function () {});
        true;
      `);
    }
    const hardware = await LocalAuthentication.hasHardwareAsync();
    if (hardware) await SecureStore.setItemAsync(BIOMETRIC_KEY, "on");
  }

  async function onPage(path: string, session: { access_token?: string; refresh_token?: string } | null) {
    if (session?.access_token && session.refresh_token) {
      await supabase.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token }).catch(() => undefined);
    }
    const onAccount = path.startsWith("/dashboard") || path.startsWith("/admin");
    if (onAccount && !signedIn.current) {
      signedIn.current = true;
      await enableDeviceFeatures().catch(() => undefined);
    }
    if (!onAccount && path.startsWith("/login")) signedIn.current = false;
    const trip = path.match(/\/(?:dashboard\/requests|airport-pickup\/confirmation)\/([0-9a-f-]{8,})/i);
    if (APP_VARIANT === "partner" && trip?.[1] && path.includes("dashboard")) {
      await startTripTracking(trip[1]).catch(() => undefined);
    } else if (APP_VARIANT === "partner" && path.startsWith("/dashboard") && !trip) {
      await stopTripTracking().catch(() => undefined);
    }
  }

  function onNav(nav: WebViewNavigation) {
    setCanGoBack(nav.canGoBack);
    setLoading(nav.loading);
    if (nav.url.includes("/mobile/payment-return")) {
      const booking = new URL(nav.url).searchParams.get("booking") || "";
      const next = booking ? `${SITE_URL}/airport-pickup/confirmation/${booking}` : `${SITE_URL}/dashboard/payments`;
      web.current?.injectJavaScript(`window.location.replace(${JSON.stringify(next)}); true;`);
    }
  }

  if (Platform.OS === "web") {
    if (typeof window !== "undefined") window.location.replace(HOME);
    return (
      <SafeAreaView style={styles.boot}>
        <Text style={styles.brand}>SettlingIN</Text>
      </SafeAreaView>
    );
  }

  if (!ready) {
    return (
      <SafeAreaView style={styles.boot}>
        <StatusBar style="dark" />
        <Image source={require("./assets/icon.png")} style={styles.logo} />
        <Text style={styles.brand}>SettlingIN</Text>
        <ActivityIndicator color="#2463eb" />
      </SafeAreaView>
    );
  }

  if (locked) {
    return (
      <SafeAreaView style={styles.boot}>
        <StatusBar style="dark" />
        <Image source={require("./assets/icon.png")} style={styles.logo} />
        <Text style={styles.brand}>SettlingIN</Text>
        <Text style={styles.copy}>Unlock with Face ID, Touch ID, or your fingerprint.</Text>
        <Pressable
          style={styles.button}
          onPress={async () => {
            const result = await LocalAuthentication.authenticateAsync({ promptMessage: "Unlock SettlingIN" });
            if (result.success) setLocked(false);
          }}
        >
          <Text style={styles.buttonText}>Unlock</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.shell} edges={["top", "left", "right"]}>
      <StatusBar style="dark" />
      {failed ? (
        <View style={styles.boot}>
          <Image source={require("./assets/icon.png")} style={styles.logo} />
          <Text style={styles.brand}>SettlingIN</Text>
          <Text style={styles.copy}>The website could not be opened. Check the connection and try again.</Text>
          <Pressable
            style={styles.button}
            onPress={() => {
              setFailed(false);
              setLoading(true);
              web.current?.reload();
            }}
          >
            <Text style={styles.buttonText}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <WebView
          ref={web}
          source={{ uri }}
          style={styles.web}
          originWhitelist={["*"]}
          javaScriptEnabled
          domStorageEnabled
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          geolocationEnabled
          allowsBackForwardNavigationGestures
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          setSupportMultipleWindows={false}
          pullToRefreshEnabled
          startInLoadingState
          applicationNameForUserAgent="SettlingINApp"
          injectedJavaScript={BRIDGE}
          onNavigationStateChange={onNav}
          onLoadEnd={() => setLoading(false)}
          onError={() => setFailed(true)}
          onHttpError={(event) => {
            if (event.nativeEvent.statusCode >= 500) setFailed(true);
          }}
          onMessage={(event) => {
            try {
              const body = JSON.parse(event.nativeEvent.data) as { type?: string; path?: string; session?: { access_token?: string; refresh_token?: string } | null };
              if (body.type === "page" && body.path) void onPage(body.path, body.session ?? null);
            } catch {
              undefined;
            }
          }}
          onShouldStartLoadWithRequest={(request) => {
            const url = request.url;
            if (url.startsWith("settlingin://") || url.startsWith("settlingindriver://")) {
              const next = paymentPath(url);
              web.current?.injectJavaScript(`window.location.href = ${JSON.stringify(next)}; true;`);
              return false;
            }
            if (external(url)) {
              void Linking.openURL(url);
              return false;
            }
            return true;
          }}
          renderLoading={() => (
            <View style={styles.loading}>
              <ActivityIndicator color="#2463eb" />
            </View>
          )}
        />
      )}
      {loading && !failed ? <View style={styles.progress} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1, backgroundColor: "#f8fafd" },
  web: { flex: 1, backgroundColor: "#f8fafd" },
  boot: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24, backgroundColor: "#f8fafd" },
  logo: { width: 64, height: 64, borderRadius: 16 },
  brand: { fontSize: 28, fontWeight: "800", color: "#102443", letterSpacing: -0.6 },
  copy: { color: "#53657c", fontSize: 15, lineHeight: 22, textAlign: "center" },
  button: { minHeight: 48, borderRadius: 14, backgroundColor: "#2463eb", alignItems: "center", justifyContent: "center", paddingHorizontal: 22 },
  buttonText: { color: "#ffffff", fontWeight: "700", fontSize: 16 },
  loading: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", backgroundColor: "#f8fafd" },
  progress: { position: "absolute", top: 0, left: 0, right: 0, height: 3, backgroundColor: "#2463eb" },
});
