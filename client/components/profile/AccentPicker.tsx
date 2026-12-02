import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { ACCENTS, BRAND, TYPE, isDarkPalette } from "@/constants/ThemePalettes";
import { useAppDispatch, useTheme } from "@/hooks/useRedux";
import { selectAccent } from "@/store/slices/themeSlice";
import type { AccentPreference } from "@/types/theme/types";
import { hapticSelection } from "@/utils/haptics";

export default function AccentPicker() {
  const { THEME, selectedAccent = "Cobalt" } = useTheme();
  const dispatch = useAppDispatch();
  const mode = isDarkPalette(THEME) ? "dark" : "light";

  return (
    <View style={styles.group}>
      <Text style={[TYPE.label, { color: THEME.textPrimary }]}>
        Accent colour
      </Text>
      <View style={styles.options}>
        {(Object.keys(ACCENTS) as AccentPreference[]).map((name) => {
          const selected = selectedAccent === name;
          const colors = ACCENTS[name][mode];
          return (
            <TouchableOpacity
              key={name}
              accessibilityRole="radio"
              accessibilityLabel={`${name} color scheme`}
              accessibilityState={{ checked: selected }}
              aria-checked={selected}
              activeOpacity={0.75}
              onPress={() => {
                if (selected) return;
                hapticSelection();
                void dispatch(selectAccent(name));
              }}
              style={styles.option}
            >
              <View style={[styles.ring, { borderColor: selected ? THEME.textPrimary : "transparent" }]}>
                <View style={[styles.swatch, { backgroundColor: colors.ink }]}>
                  {selected && <Feather name="check" size={14} color={colors.onInk} accessible={false} />}
                </View>
              </View>
              <Text style={[TYPE.caption, { color: THEME.textPrimary }]}>
                {name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: BRAND.spacing.sm, marginTop: BRAND.spacing.md },
  options: { flexDirection: "row", flexWrap: "wrap", gap: BRAND.spacing.sm },
  option: { minWidth: BRAND.touchTarget, minHeight: BRAND.touchTarget, alignItems: "center", gap: 3, padding: 4 },
  ring: { padding: 3, borderRadius: 20, borderWidth: 1 },
  swatch: {
    height: 26,
    width: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
});
