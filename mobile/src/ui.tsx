import { ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { colors } from "./theme";

export function Screen({ children }: { children: ReactNode }) {
  return <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">{children}</ScrollView>;
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Muted({ children }: { children: ReactNode }) {
  return <Text style={styles.muted}>{children}</Text>;
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function Field({ label, value, onChange, placeholder, secure, keyboard }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; secure?: boolean; keyboard?: "default" | "email-address" | "phone-pad" | "numeric" }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} secureTextEntry={secure} keyboardType={keyboard} autoCapitalize={keyboard === "email-address" ? "none" : "sentences"} style={styles.input} placeholderTextColor={colors.muted} />
    </View>
  );
}

export function Button({ label, onPress, tone = "primary", disabled }: { label: string; onPress: () => void; tone?: "primary" | "ghost" | "danger"; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.button, tone === "ghost" && styles.ghost, tone === "danger" && styles.danger, disabled && styles.disabled]}>
      <Text style={[styles.buttonText, tone === "ghost" && styles.ghostText]}>{label}</Text>
    </Pressable>
  );
}

export function Tabs({ items, value, onChange }: { items: { id: string; label: string }[]; value: string; onChange: (id: string) => void }) {
  return (
    <View style={styles.tabs}>
      {items.map((item) => (
        <Pressable key={item.id} onPress={() => onChange(item.id)} style={[styles.tab, value === item.id && styles.tabOn]}>
          <Text style={[styles.tabText, value === item.id && styles.tabTextOn]}>{item.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Busy({ show }: { show: boolean }) {
  if (!show) return null;
  return <ActivityIndicator color={colors.primary} style={{ marginVertical: 12 }} />;
}

const styles = StyleSheet.create({
  screen: { padding: 16, paddingBottom: 40, gap: 12, backgroundColor: colors.background },
  title: { fontSize: 28, fontWeight: "700", color: colors.foreground },
  muted: { color: colors.muted, fontSize: 15, lineHeight: 21 },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 14, gap: 8, borderWidth: 1, borderColor: colors.border },
  field: { gap: 6 },
  label: { color: colors.foreground, fontWeight: "600" },
  input: { minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, backgroundColor: "#fff", color: colors.foreground },
  button: { minHeight: 48, borderRadius: 999, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  ghost: { backgroundColor: "#e5eef7" },
  danger: { backgroundColor: colors.danger },
  disabled: { opacity: 0.5 },
  buttonText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  ghostText: { color: colors.foreground },
  tabs: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tab: { minHeight: 40, borderRadius: 999, paddingHorizontal: 12, justifyContent: "center", backgroundColor: "#e5eef7" },
  tabOn: { backgroundColor: colors.primary },
  tabText: { color: colors.foreground, fontWeight: "600" },
  tabTextOn: { color: "#fff" },
});
