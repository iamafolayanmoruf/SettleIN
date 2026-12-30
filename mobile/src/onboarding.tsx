import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "./theme";
import { Button, Icon, type IconName } from "./ui";

const slides: { icon: IconName; title: string; body: string }[] = [
  { icon: "home-outline", title: "Welcome to SettlingIN", body: "Helping you settle into the UK with trusted services, in one account that stays in step with the website." },
  { icon: "airplane-outline", title: "Airport Pickup", body: "Book your arrival transfer and follow the driver in real time, from landing through to drop-off." },
  { icon: "grid-outline", title: "Find trusted services", body: "Accommodation, career support, cleaning, translation, and driving assistance, ready when you need them." },
  { icon: "albums-outline", title: "Everything in one place", body: "Bookings, payments, notifications, support, and reviews stay together on your phone." },
];

export function Onboarding({ onCreate, onSignIn, onSkip }: { onCreate: () => void; onSignIn: () => void; onSkip: () => void }) {
  const [index, setIndex] = useState(0);
  const slide = slides[index];
  const last = index === slides.length - 1;

  return (
    <SafeAreaView style={styles.shell}>
      <View style={styles.top}>
        <Text style={styles.brand}>SettlingIN</Text>
        <Pressable onPress={onSkip}><Text style={styles.skip}>Skip</Text></Pressable>
      </View>
      <View style={styles.hero}>
        <View style={styles.icon}><Icon name={slide.icon} size={42} color={colors.primary} /></View>
        <Text style={styles.title}>{slide.title}</Text>
        <Text style={styles.body}>{slide.body}</Text>
      </View>
      <View style={styles.dots}>
        {slides.map((item, dot) => <View key={item.title} style={[styles.dot, dot === index && styles.dotOn]} />)}
      </View>
      {last ? (
        <View style={styles.actions}>
          <Button label="Create account" onPress={onCreate} />
          <Button label="Sign in" tone="ghost" onPress={onSignIn} />
        </View>
      ) : (
        <View style={styles.actions}>
          <Button label="Continue" onPress={() => setIndex(index + 1)} />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 24, paddingBottom: 20 },
  top: { minHeight: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  brand: { fontSize: 20, fontWeight: "800", color: colors.primary, letterSpacing: -0.4 },
  skip: { color: colors.muted, fontWeight: "700", fontSize: 16 },
  hero: { flex: 1, justifyContent: "center", gap: 16 },
  icon: { width: 88, height: 88, borderRadius: 28, backgroundColor: colors.tint, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 34, lineHeight: 40, fontWeight: "800", color: colors.foreground, letterSpacing: -0.8 },
  body: { fontSize: 17, lineHeight: 26, color: colors.muted },
  dots: { flexDirection: "row", gap: 8, marginBottom: 18 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotOn: { width: 22, backgroundColor: colors.primary },
  actions: { gap: 10 },
});
