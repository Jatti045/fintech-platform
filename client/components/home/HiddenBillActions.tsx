import React, { useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { BRAND, TYPE } from "@/constants/ThemePalettes";
import { useTheme } from "@/hooks/useRedux";

interface HiddenBill {
  key: string;
  name: string;
}

export interface HiddenBillActionsProps {
  hiddenBills: HiddenBill[];
  latestChange?: HiddenBill & {
    dismissed: boolean;
    status: "pending" | "saved" | "temporary";
  };
  onRestore: (key: string) => void;
}

function changeMessage({ name, dismissed, status }: NonNullable<HiddenBillActionsProps["latestChange"]>) {
  if (status === "pending") return dismissed ? `Hiding ${name}…` : `Restoring ${name}…`;
  const result = dismissed ? `${name} hidden.` : `${name} restored.`;
  return status === "temporary"
    ? `${result} This change applies for now and could not be saved.`
    : result;
}

export default function HiddenBillActions({
  hiddenBills,
  latestChange,
  onRestore,
}: HiddenBillActionsProps) {
  const { THEME } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const buttonStyle = {
    alignSelf: "flex-start" as const,
    minHeight: BRAND.touchTarget,
    justifyContent: "center" as const,
  };
  const actionText = [TYPE.label, { color: THEME.primary }];

  return (
    <View>
      {latestChange && (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[TYPE.caption, { color: THEME.textSecondary }]}
        >
          {changeMessage(latestChange)}
        </Text>
      )}
      {latestChange?.dismissed && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Undo hiding ${latestChange.name}`}
          onPress={() => onRestore(latestChange.key)}
          style={buttonStyle}
        >
          <Text style={actionText}>Undo</Text>
        </TouchableOpacity>
      )}
      {hiddenBills.length > 0 && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Hidden bills, ${hiddenBills.length}`}
          accessibilityState={{ expanded }}
          onPress={() => setExpanded((previous) => !previous)}
          style={buttonStyle}
        >
          <Text style={actionText}>Hidden bills ({hiddenBills.length})</Text>
        </TouchableOpacity>
      )}
      {expanded && hiddenBills.map(({ key, name }) => (
        <TouchableOpacity
          key={key}
          accessibilityRole="button"
          accessibilityLabel={`Restore ${name}`}
          onPress={() => onRestore(key)}
          style={buttonStyle}
        >
          <Text style={actionText}>Restore {name}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}
