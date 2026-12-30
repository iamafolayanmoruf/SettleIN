import { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { colors } from "./theme";

export function Splash({ onDone }: { onDone: () => void }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.86)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 520, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 7, useNativeDriver: true }),
    ]).start();
    const timer = setTimeout(onDone, 2000);
    return () => clearTimeout(timer);
  }, [onDone, opacity, scale]);

  return (
    <View style={styles.splash}>
      <Animated.View style={{ opacity, transform: [{ scale }], alignItems: "center", gap: 10 }}>
        <Text style={styles.word}>SettlingIN</Text>
        <Text style={styles.tag}>Settle into the UK</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  word: { color: "#fff", fontSize: 40, fontWeight: "800", letterSpacing: -1.2 },
  tag: { color: "#d6e6ff", fontSize: 15, fontWeight: "600" },
});
