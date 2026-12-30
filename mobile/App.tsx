import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";
import * as Linking from "expo-linking";
import { Component, useCallback, useEffect, useState, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { api } from "./src/api";
import { AuthScreen, type AuthMode } from "./src/auth";
import { Onboarding } from "./src/onboarding";
import { Portal, unlockIfNeeded, type Me } from "./src/portal";
import { supabase } from "./src/session";
import { Splash } from "./src/splash";
import { colors } from "./src/theme";
import { Button, Title } from "./src/ui";

const ONBOARDED = "settlingin.onboarded";

class AppErrorBoundary extends Component<{ children: ReactNode }, { message: string }> {
  state = { message: "" };
  static getDerivedStateFromError(error: Error) {
    return { message: error.message || "The app could not open." };
  }
  render() {
    if (!this.state.message) return this.props.children;
    return (
      <SafeAreaView style={styles.boot}>
        <Title>SettlingIN</Title>
        <Text style={styles.bootText}>{this.state.message}</Text>
        <Button label="Try again" onPress={() => this.setState({ message: "" })} />
      </SafeAreaView>
    );
  }
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppErrorBoundary>
        <Root />
      </AppErrorBoundary>
    </SafeAreaProvider>
  );
}

function Root() {
  const [splash, setSplash] = useState(true);
  const [ready, setReady] = useState(false);
  const [onboarded, setOnboarded] = useState(false);
  const [locked, setLocked] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [mode, setMode] = useState<AuthMode | "welcome">("welcome");
  const finishSplash = useCallback(() => setSplash(false), []);

  async function refreshMe() {
    const profile = await api<Me>("/api/mobile/me");
    setMe(profile);
  }

  async function finishOnboarding(next: AuthMode | "welcome") {
    await AsyncStorage.setItem(ONBOARDED, "yes");
    setOnboarded(true);
    setMode(next);
  }

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(ONBOARDED),
      supabase.auth.getSession(),
    ]).then(async ([seen, session]) => {
      setOnboarded(seen === "yes");
      if (session.data.session) {
        const unlocked = await unlockIfNeeded();
        if (!unlocked) setLocked(true);
        await refreshMe().catch(() => setMe(null));
      }
      setReady(true);
    }).catch(() => setReady(true));
    const auth = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) setMe(null);
    });
    const sub = Linking.addEventListener("url", ({ url }) => {
      if (url.includes("type=recovery") || url.includes("reset")) setMode("reset");
    });
    return () => {
      sub.remove();
      auth.data.subscription.unsubscribe();
    };
  }, []);

  if (splash || !ready) {
    return (
      <>
        <StatusBar style="light" />
        <Splash onDone={finishSplash} />
      </>
    );
  }

  if (locked) {
    return (
      <SafeAreaView style={styles.boot}>
        <Title>SettlingIN</Title>
        <Button label="Unlock" onPress={() => void unlockIfNeeded().then((ok) => { if (ok) setLocked(false); })} />
      </SafeAreaView>
    );
  }

  if (!me && !onboarded) {
    return (
      <>
        <StatusBar style="dark" />
        <Onboarding onCreate={() => void finishOnboarding("register")} onSignIn={() => void finishOnboarding("login")} onSkip={() => void finishOnboarding("login")} />
      </>
    );
  }

  if (!me) {
    return (
      <SafeAreaView style={styles.shell}>
        <StatusBar style="dark" />
        <AuthScreen mode={mode === "welcome" ? "login" : mode} onMode={setMode} onSignedIn={refreshMe} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.shell} edges={["top", "left", "right"]}>
      <StatusBar style="dark" />
      <Portal me={me} onSignedOut={() => setMe(null)} onRefreshMe={refreshMe} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1, backgroundColor: colors.background },
  boot: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, backgroundColor: colors.background },
  bootText: { color: colors.foreground, fontWeight: "700" },
});
