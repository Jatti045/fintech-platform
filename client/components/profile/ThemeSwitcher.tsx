import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { BRAND, TYPE, isColorTheme } from "@/constants/ThemePalettes";
import { useTheme } from "@/hooks/useRedux";
import { hapticSelection } from "@/utils/haptics";
import { THEME_OPTIONS } from "@/utils/profile/profileService";
import type { ThemeSwitcherProps } from "@/types/profile/types";

const icons = { System: "smartphone", Light: "sun", Dark: "moon" } as const;

export default function ThemeSwitcher({
  selectedTheme,
  onThemeSelect,
}: ThemeSwitcherProps) {
  const { THEME } = useTheme();
  return (
    <View style={[styles.options, { backgroundColor: THEME.subtleSurface }]}>
      {THEME_OPTIONS.map(({ name, color: swatch }) => {
        const selected = selectedTheme === name;
        const color = selected ? THEME.textPrimary : THEME.textSecondary;
        const icon = selected ? "check" : isColorTheme(name) ? null : icons[name];
        return (
          <TouchableOpacity
            key={name}
            activeOpacity={0.75}
            onPress={() => {
              if (selected) return;
              hapticSelection();
              onThemeSelect(name);
            }}
            accessibilityRole="button"
            accessibilityLabel={`${name} theme`}
            accessibilityState={{ selected }}
            style={[
              styles.option,
              {
                backgroundColor: selected ? THEME.accentSurface : "transparent",
              },
            ]}
          >
            {icon ? <Feather name={icon} size={16} color={color} accessible={false} />
              : <View style={[styles.swatch, { backgroundColor: swatch, borderColor: THEME.border }]} />}
            <Text
              style={[
                TYPE.caption,
                { color, fontWeight: selected ? "700" : "500", flexShrink: 1 },
              ]}
            >
              {name}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  options: {
    borderRadius: BRAND.radius.input,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: BRAND.spacing.xs,
    padding: BRAND.spacing.xs,
  },
  option: {
    flexGrow: 1,
    flexBasis: "31%",
    flexDirection: "row",
    gap: BRAND.spacing.xs,
    paddingHorizontal: BRAND.spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    minHeight: BRAND.touchTarget,
    borderRadius: 7,
  },
  swatch: { width: 14, height: 14, borderRadius: 7, borderWidth: StyleSheet.hairlineWidth },
});
