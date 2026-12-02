import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import BrandButton from "@/components/brand/BrandButton";
import FundleafLoader from "@/components/brand/FundleafLoader";
import ThemedSwitch from "@/components/global/ThemedSwitch";
import ProfileSectionHeader from "@/components/profile/ProfileSectionHeader";
import { BRAND, TYPE } from "@/constants/ThemePalettes";
import { useBuddySession } from "@/features/buddy/BuddySession";
import { CHATGPT_USAGE_URL, OPENAI_PRIVACY_URL } from "@/features/buddy/config";
import { useTheme } from "@/hooks/useRedux";
import { BuddyAction, BuddyFeedback, useBuddyLinks } from "./BuddyFeedback";

type Section = "privacy" | "plan" | "model";

function DisclosureRow({ title, icon, value, expanded, onPress }: {
  title: string;
  icon: React.ComponentProps<typeof Feather>["name"];
  value?: string;
  expanded: boolean;
  onPress: () => void;
}) {
  const { THEME } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title}
      accessibilityHint={value} accessibilityState={{ expanded }} onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: THEME.surfaceHover }]}>
      <Feather name={icon} size={17} color={THEME.primary} accessible={false} />
      <Text style={[TYPE.label, styles.grow, { color: THEME.textPrimary }]}>{title}</Text>
      {value && <Text style={[TYPE.caption, styles.value, { color: THEME.textSecondary }]}>{value}</Text>}
      <Feather name={expanded ? "chevron-up" : "chevron-down"} size={16} color={THEME.textSecondary} accessible={false} />
    </Pressable>
  );
}

const PLAN_STATUS = {
  connected: "Connected",
  disconnected: "Connect",
  plan_required: "Permission needed",
  reconnect: "Reconnect",
  ineligible: "Check eligibility",
} as const;

export default function BuddyProfileSettings() {
  const { THEME } = useTheme();
  const buddy = useBuddySession();
  const links = useBuddyLinks();
  const [section, setSection] = useState<Section | null>(null);

  function toggle(next: Section) {
    setSection(current => current === next ? null : next);
  }

  const status = buddy?.connection?.status;
  const connected = status === "connected";
  const busy = buddy?.operation !== null || buddy?.sharingPending;
  const model = buddy?.models.find(({ id }) => id === buddy.model);
  const loadingModels = buddy?.operation === "models" || buddy?.operation === "loading" || buddy?.operation === "connecting";
  const divider = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: THEME.border };

  return (
    <View style={styles.container}>
      <ProfileSectionHeader title="Finance Buddy" />
      {!buddy ? (
        <Text style={[TYPE.body, { color: THEME.textSecondary }]}>
          Use the latest Fundleaf Android or iOS build to connect ChatGPT.
        </Text>
      ) : (
        <>
          <View style={[styles.panel, { backgroundColor: THEME.surface }]}>
            <View style={styles.row}>
              <Feather name="shield" size={17} color={THEME.primary} accessible={false} />
              <Text style={[TYPE.label, styles.grow, { color: THEME.textPrimary }]}>Share summary</Text>
              {buddy.operation === "loading" ? <FundleafLoader color={THEME.primary} size="small" /> : (
                <ThemedSwitch accessibilityLabel="Share summary"
                  accessibilityHint="Send the current month’s financial summary to ChatGPT with your questions."
                  value={buddy.sharing}
                  disabled={!buddy.canChangeSharing}
                  onValueChange={value => void buddy.setSharing(value)} />
              )}
            </View>
            {buddy.sharingSaveError && (
              <View style={styles.details}>
                <Text accessibilityRole="alert" style={[TYPE.caption, { color: THEME.danger }]}>
                  {buddy.sharingSaveError === "disable"
                    ? "Sharing is off for this session. Fundleaf couldn’t save the change to this device."
                    : "Fundleaf couldn’t turn on sharing. Please try again."}
                </Text>
                {buddy.sharingSaveError === "disable" && (
                  <BuddyAction label="Retry saving sharing off" disabled={!connected || busy}
                    onPress={() => void buddy.setSharing(false)} />
                )}
              </View>
            )}
            <DisclosureRow title="Privacy" icon="info" expanded={section === "privacy"} onPress={() => toggle("privacy")} />
            {section === "privacy" && (
              <View style={styles.details}>
                <Text style={[TYPE.body, { color: THEME.textSecondary }]}>
                  When you send a question, OpenAI receives your recent chat and this month’s income, spending,
                  category names, and budget totals. Leave account numbers and other private details out of questions.
                </Text>
                <Text style={[TYPE.body, { color: THEME.textSecondary }]}>
                  Your choice is saved on this device for the current ChatGPT connection.
                </Text>
                <Text style={[TYPE.body, { color: THEME.textSecondary }]}>
                  Turning off sharing stops the current reply and clears this chat in Fundleaf.
                  OpenAI may already have received the request.
                </Text>
                <BuddyAction label="OpenAI privacy policy" link onPress={() => links.openLink(OPENAI_PRIVACY_URL)} />
              </View>
            )}

            <View style={divider}>
              <DisclosureRow title="ChatGPT plan" icon="user" value={status ? PLAN_STATUS[status] : undefined}
                expanded={section === "plan"} onPress={() => toggle("plan")} />
              {section === "plan" && (
                <View style={styles.details}>
                  {buddy.connection?.email && (
                    <Text selectable style={[TYPE.caption, { color: THEME.textSecondary }]}>{buddy.connection.email}</Text>
                  )}
                  {connected ? (
                    <Text style={[TYPE.body, { color: THEME.textSecondary }]}>
                      Buddy replies use your connected ChatGPT plan.
                    </Text>
                  ) : status ? (
                    <BrandButton label={status === "reconnect" || status === "ineligible"
                      ? "Restore ChatGPT connection" : "Continue with ChatGPT"}
                      loading={buddy.operation === "connecting"} loadingLabel="Waiting for ChatGPT…"
                      disabled={busy} onPress={() => void buddy.connect()} />
                  ) : busy ? (
                    <FundleafLoader color={THEME.primary} />
                  ) : (
                    <BuddyAction label="Retry connection check" onPress={() => void buddy.reload()} />
                  )}
                  {(buddy.connection?.accounts.length ?? 0) > 0 && (
                    <>
                      <Text style={[TYPE.label, { color: THEME.textPrimary }]}>Switch account</Text>
                      {buddy.connection?.accounts.map((account, index) => (
                        <BuddyAction key={account.id} label={`${account.email ?? "ChatGPT account"} · Connection ${index + 1}`}
                          disabled={busy || account.id === buddy.connection?.accountId}
                          onPress={() => void buddy.selectAccount(account.id)} />
                      ))}
                      <BuddyAction label="Add ChatGPT account" disabled={busy} onPress={() => void buddy.connect(true)} />
                      <View style={styles.actions}>
                        <BuddyAction label="Manage usage" link onPress={() => links.openLink(CHATGPT_USAGE_URL)} />
                        {status !== "disconnected" && (
                          <BuddyAction label="Disconnect" disabled={busy} onPress={() => void buddy.disconnect()} />
                        )}
                      </View>
                    </>
                  )}
                  {buddy.operation === "connecting" && <BuddyAction label="Cancel connection" onPress={buddy.cancel} />}
                </View>
              )}
            </View>

            {connected && (
              <View style={divider}>
                <DisclosureRow title="ChatGPT model" icon="cpu" value={loadingModels ? "Loading…" : model?.label ?? "Choose model"}
                  expanded={section === "model"} onPress={() => toggle("model")} />
                {section === "model" && (
                  <View style={styles.details} accessibilityRole="radiogroup">
                    {buddy.models.map(option => {
                      const selected = option.id === buddy.model;
                      return (
                        <Pressable key={option.id} accessibilityRole="radio" accessibilityLabel={option.label}
                          accessibilityState={{ checked: selected, disabled: busy }} disabled={busy}
                          onPress={() => { buddy.setModel(option.id); setSection(null); }}
                          style={({ pressed }) => [styles.model, {
                            backgroundColor: selected || pressed ? THEME.accentSurface : THEME.subtleSurface,
                          }]}>
                          <Text style={[TYPE.body, styles.grow, { color: THEME.textPrimary }]}>{option.label}</Text>
                          {selected && <Feather name="check" size={17} color={THEME.primary} accessible={false} />}
                        </Pressable>
                      );
                    })}
                    {!loadingModels && buddy.models.length === 0 && (
                      <Text style={[TYPE.body, { color: THEME.textSecondary }]}>No models available. Try refreshing.</Text>
                    )}
                    <BuddyAction label="Refresh models" disabled={busy} onPress={() => void buddy.refreshModels()} />
                  </View>
                )}
              </View>
            )}
          </View>
          <BuddyFeedback buddy={buddy} {...links} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: BRAND.spacing.sm },
  panel: { borderRadius: BRAND.radius.card, overflow: "hidden", paddingVertical: BRAND.spacing.xs },
  grow: { flex: 1 },
  value: { flexShrink: 1, maxWidth: "50%", textAlign: "right" },
  row: {
    minHeight: BRAND.touchTarget, flexDirection: "row", alignItems: "center",
    gap: BRAND.spacing.sm, paddingHorizontal: BRAND.spacing.md,
  },
  details: { gap: BRAND.spacing.sm, paddingHorizontal: BRAND.spacing.md, paddingBottom: BRAND.spacing.sm },
  actions: { flexDirection: "row", flexWrap: "wrap", columnGap: BRAND.spacing.lg },
  model: {
    minHeight: BRAND.touchTarget, paddingHorizontal: BRAND.spacing.md, paddingVertical: BRAND.spacing.sm,
    borderRadius: BRAND.radius.input, flexDirection: "row", alignItems: "center", gap: BRAND.spacing.sm,
  },
});
