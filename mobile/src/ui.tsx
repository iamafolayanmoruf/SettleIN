import { Ionicons } from "@expo/vector-icons";
import { ReactNode, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { colors, radius } from "./theme";

export type IconName = keyof typeof Ionicons.glyphMap;

export function Icon({ name, size = 22, color = colors.foreground }: { name: IconName; size?: number; color?: string }) {
  return <Ionicons name={name} size={size} color={color} />;
}

export function Screen({ children, refreshing, onRefresh }: { children: ReactNode; refreshing?: boolean; onRefresh?: () => void }) {
  return (
    <ScrollView
      contentContainerStyle={styles.screen}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} tintColor={colors.primary} /> : undefined}
    >
      {children}
    </ScrollView>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Heading({ children }: { children: ReactNode }) {
  return <Text style={styles.heading}>{children}</Text>;
}

export function Muted({ children }: { children: ReactNode }) {
  return <Text style={styles.muted}>{children}</Text>;
}

export function Card({ children, onPress }: { children: ReactNode; onPress?: () => void }) {
  if (!onPress) return <View style={styles.card}>{children}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      {children}
    </Pressable>
  );
}

export function Field({ label, value, onChange, placeholder, secure, keyboard, multiline }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; secure?: boolean; keyboard?: "default" | "email-address" | "phone-pad" | "numeric"; multiline?: boolean }) {
  const [hidden, setHidden] = useState(Boolean(secure));
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputWrap}>
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          secureTextEntry={secure ? hidden : false}
          keyboardType={keyboard}
          multiline={multiline}
          autoCapitalize={keyboard === "email-address" ? "none" : "sentences"}
          style={[styles.input, multiline && styles.area, secure && styles.inputSecure]}
          placeholderTextColor={colors.muted}
        />
        {secure ? (
          <Pressable onPress={() => setHidden((value) => !value)} style={styles.eye} accessibilityLabel={hidden ? "Show password" : "Hide password"}>
            <Icon name={hidden ? "eye-outline" : "eye-off-outline"} size={20} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function Button({ label, onPress, tone = "primary", disabled }: { label: string; onPress: () => void; tone?: "primary" | "ghost" | "danger"; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [styles.button, tone === "ghost" && styles.ghost, tone === "danger" && styles.danger, (disabled || pressed) && styles.dim]}>
      <Text style={[styles.buttonText, tone === "ghost" && styles.ghostText]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, selected && styles.chipOn]}>
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export function Pill({ label, tone = "blue" }: { label: string; tone?: "blue" | "green" | "amber" | "red" }) {
  return <Text style={[styles.pill, tone === "green" && styles.pillGreen, tone === "amber" && styles.pillAmber, tone === "red" && styles.pillRed]}>{label}</Text>;
}

export function Busy({ show }: { show: boolean }) {
  if (!show) return null;
  return <ActivityIndicator color={colors.primary} style={{ marginVertical: 8 }} />;
}

export function Skeleton() {
  return (
    <View style={{ gap: 12 }}>
      <View style={styles.skel} />
      <View style={[styles.skel, { height: 128 }]} />
      <View style={styles.skel} />
    </View>
  );
}

export function EmptyState({ icon, title, body, action, onPress }: { icon: IconName; title: string; body: string; action?: string; onPress?: () => void }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}><Icon name={icon} size={28} color={colors.primary} /></View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.muted}>{body}</Text>
      {action && onPress ? <Button label={action} onPress={onPress} /> : null}
    </View>
  );
}

export function ListRow({ icon, title, subtitle, badge, onPress }: { icon: IconName; title: string; subtitle?: string; badge?: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.rowIcon}><Icon name={icon} size={20} color={colors.primary} /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.rowSub}>{subtitle}</Text> : null}
      </View>
      {badge ? <Pill label={badge} /> : null}
      <Icon name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

export function Progress({ step, total }: { step: number; total: number }) {
  return (
    <View style={styles.progressTrack}>
      <View style={[styles.progressFill, { width: `${Math.max(8, (step / total) * 100)}%` }]} />
    </View>
  );
}

export function Section({ title, action, onPress }: { title: string; action?: string; onPress?: () => void }) {
  return (
    <View style={styles.section}>
      <Heading>{title}</Heading>
      {action && onPress ? <Pressable onPress={onPress}><Text style={styles.link}>{action}</Text></Pressable> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 20, paddingBottom: 40, gap: 14 },
  title: { fontSize: 32, fontWeight: "800", color: colors.foreground, letterSpacing: -0.8 },
  heading: { fontSize: 20, fontWeight: "700", color: colors.foreground, letterSpacing: -0.3 },
  muted: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, gap: 8, shadowColor: "#10233a", shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  pressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  field: { gap: 6 },
  label: { color: colors.foreground, fontWeight: "600", fontSize: 14 },
  inputWrap: { position: "relative", justifyContent: "center" },
  input: { minHeight: 54, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, backgroundColor: colors.card, color: colors.foreground, fontSize: 16 },
  inputSecure: { paddingRight: 48 },
  area: { minHeight: 120, paddingTop: 12, textAlignVertical: "top" },
  eye: { position: "absolute", right: 8, height: 44, width: 44, alignItems: "center", justifyContent: "center" },
  button: { minHeight: 54, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  ghost: { backgroundColor: colors.tint },
  danger: { backgroundColor: colors.danger },
  dim: { opacity: 0.6 },
  buttonText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  ghostText: { color: colors.primary },
  chip: { minHeight: 42, borderRadius: radius.pill, paddingHorizontal: 14, justifyContent: "center", backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipOn: { backgroundColor: colors.tint, borderColor: colors.primary },
  chipText: { color: colors.foreground, fontWeight: "600" },
  chipTextOn: { color: colors.primary },
  pill: { alignSelf: "flex-start", overflow: "hidden", borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: colors.tint, color: colors.primary, fontSize: 12, fontWeight: "700" },
  pillGreen: { backgroundColor: colors.successSoft, color: "#0f7a56" },
  pillAmber: { backgroundColor: colors.warningSoft, color: "#9a6700" },
  pillRed: { backgroundColor: colors.dangerSoft, color: colors.danger },
  skel: { height: 76, borderRadius: radius.lg, backgroundColor: "#e4eef6" },
  empty: { alignItems: "center", gap: 10, paddingVertical: 28, paddingHorizontal: 12 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.tint, alignItems: "center", justifyContent: "center" },
  emptyTitle: { fontSize: 20, fontWeight: "800", color: colors.foreground },
  row: { minHeight: 68, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, paddingHorizontal: 14, paddingVertical: 12 },
  rowIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: colors.tint, alignItems: "center", justifyContent: "center" },
  rowTitle: { color: colors.foreground, fontWeight: "700", fontSize: 16 },
  rowSub: { color: colors.muted, fontSize: 13 },
  progressTrack: { height: 6, borderRadius: 99, backgroundColor: colors.border, overflow: "hidden" },
  progressFill: { height: 6, borderRadius: 99, backgroundColor: colors.primary },
  section: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 },
  link: { color: colors.primary, fontWeight: "700" },
});
