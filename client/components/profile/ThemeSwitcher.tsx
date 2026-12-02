import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { BRAND, TYPE, resolvePalette } from "@/constants/ThemePalettes";
import { useTheme } from "@/hooks/useRedux";
import { hapticSelection } from "@/utils/haptics";
import { THEME_OPTIONS } from "@/utils/profile/profileService";
import type { ThemeSwitcherProps } from "@/types/profile/types";

export default function ThemeSwitcher({ selectedTheme, onThemeSelect }: ThemeSwitcherProps) {
  const { THEME, selectedAccent } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Appearance" style={styles.options}>
      {THEME_OPTIONS.map(({ name }) => {
        const selected = selectedTheme === name;
        const left = resolvePalette(name === "Dark" ? "Dark" : "Light", selectedAccent);
        const right = resolvePalette(name === "Light" ? "Light" : "Dark", selectedAccent);
        return (
          <TouchableOpacity key={name} accessibilityRole="radio" accessibilityLabel={`${name} theme`}
            accessibilityState={{ checked: selected }} aria-checked={selected} activeOpacity={0.75}
            onPress={() => {
              if (!selected) {
                hapticSelection();
                onThemeSelect(name);
              }
            }}
            style={[styles.option, { borderColor: selected ? THEME.primary : THEME.border }]}>
            <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
              style={[styles.preview, { backgroundColor: left.background }]}>
              <View style={[styles.previewHalf, { backgroundColor: right.background }]} />
              <View style={[styles.previewCard, { backgroundColor: left.surface, borderColor: left.border }]}>
                <View style={[styles.previewInk, { backgroundColor: left.primary }]} />
                <View style={[styles.previewLine, { backgroundColor: left.textSecondary }]} />
              </View>
            </View>
            <View style={styles.caption}>
              <Text style={[TYPE.caption, styles.label, { color: THEME.textPrimary }]}>{name}</Text>
              {selected && <Feather name="check" size={12} color={THEME.primary} accessible={false} />}
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  options: { flexDirection: "row", flexWrap: "wrap", gap: BRAND.spacing.xs },
  option: {
    flexGrow: 1, flexBasis: 75, padding: BRAND.spacing.xs, gap: BRAND.spacing.xs,
    minHeight: BRAND.touchTarget, borderRadius: BRAND.radius.input, borderWidth: 1,
  },
  preview: { height: 42, overflow: "hidden", borderRadius: 6, justifyContent: "center", paddingHorizontal: 6 },
  previewHalf: { position: "absolute", top: 0, bottom: 0, right: 0, width: "50%" },
  previewCard: { padding: 5, borderRadius: 5, borderWidth: StyleSheet.hairlineWidth, gap: 5 },
  previewInk: { width: "45%", height: 3, borderRadius: 2 },
  previewLine: { width: "72%", height: 2, borderRadius: 2 },
  caption: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 2, minHeight: 20 },
  label: { flexShrink: 1, textAlign: "center" },
});
