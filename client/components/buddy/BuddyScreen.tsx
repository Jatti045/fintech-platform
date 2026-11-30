import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import BrandButton from "@/components/brand/BrandButton";
import FundleafLoader from "@/components/brand/FundleafLoader";
import ScreenHeading from "@/components/global/ScreenHeading";
import ThemedSwitch from "@/components/global/ThemedSwitch";
import { BRAND, TYPE } from "@/constants/ThemePalettes";
import { CHATGPT_CONNECTIONS_URL, CHATGPT_USAGE_URL, isBuddyTabEnabled, OPENAI_PRIVACY_URL } from "@/features/buddy/config";
import { createChatGptProvider } from "@/features/buddy/chatgpt-provider";
import { nativeBuddyAuth } from "@/features/buddy/native-auth";
import { MAX_QUESTION_LENGTH } from "@/features/buddy/types";
import { currentBuddyMonth, useBuddy } from "@/features/buddy/use-buddy";
import { useTheme, useUser } from "@/hooks/useRedux";
import { sessionGeneration } from "@/utils/session";

const PROMPTS = [
  "Where did most of my money go?",
  "Which budgets need my attention?",
  "Where could I cut back this month?",
];

const FEEDBACK = {
  cancelled: "",
  connect: "ChatGPT couldn’t connect. Try signing in again.",
  authorization: "ChatGPT couldn’t use this connection. Try restoring it.",
  policy: "ChatGPT blocked this request. Review your workspace settings or try another account.",
  disabled: "Finance Buddy is unavailable right now. Check your connection and try again.",
  model: "This model is unavailable. Refresh your models to see current options.",
  models_unavailable: "ChatGPT models couldn’t load. Try refreshing.",
  models_empty: "ChatGPT returned no selectable models for this account.",
  plan: "This ChatGPT account or workspace can’t use plan sharing right now.",
  limit: "You reached a ChatGPT usage limit. Review it in ChatGPT settings.",
  busy: "Wait a moment and try again.",
  temporary: "Buddy couldn’t complete that request. Please try again.",
  response: "ChatGPT couldn’t finish that reply. Please try again.",
  financial_report: "Your current month’s report couldn’t load. Try again when you’re online.",
  remote_revocation: "This device is disconnected. To confirm remote access was removed, check your ChatGPT settings.",
};

function TextAction({ label, onPress, disabled, link }: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  link?: boolean;
}) {
  const { THEME } = useTheme();
  return (
    <Pressable accessibilityRole={link ? "link" : "button"} accessibilityLabel={label} accessibilityState={{ disabled }}
      disabled={disabled} onPress={onPress} style={styles.action}>
      <Text style={[TYPE.caption, { color: disabled ? THEME.textDisabled : THEME.primary, fontWeight: "700" }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function BuddyConversation({ owner, generation, period }: {
  owner: string;
  generation: number;
  period: ReturnType<typeof currentBuddyMonth>;
}) {
  const { THEME } = useTheme();
  const provider = useMemo(() => createChatGptProvider(owner, generation), [owner, generation]);
  const buddy = useBuddy(provider, generation, period);
  const [linkFailed, setLinkFailed] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showAccounts, setShowAccounts] = useState(false);
  const [showModels, setShowModels] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const input = useRef<TextInput>(null);
  const connected = buddy.connection?.status === "connected";
  const busy = buddy.operation !== null;
  const loadingModels = buddy.operation === "models" || buddy.operation === "loading"
    || buddy.operation === "connecting";
  const month = new Date(Date.UTC(period.currentYear, period.currentMonth, 1)).toLocaleDateString(
    undefined, { month: "long", year: "numeric", timeZone: "UTC" },
  );
  const canSend = Boolean(buddy.sharing && buddy.model && !busy && buddy.draft.trim() && buddy.feedback !== "limit");
  const accounts = buddy.connection?.accounts ?? [];
  const model = buddy.models.find(({ id }) => id === buddy.model);
  const recovery = buddy.connection?.status === "reconnect" || buddy.connection?.status === "ineligible";
  const disclosure = "OpenAI receives your questions, recent turns, and monthly income, spending, category names, and budget totals. Turning off sharing stops the current reply and clears this chat here. OpenAI may already have received the request.";

  function openLink(url: string) {
    setLinkFailed(false);
    void Linking.openURL(url).catch(() => setLinkFailed(true));
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.flex}>
      <View style={[styles.page, styles.header, { borderBottomColor: THEME.border }]}>
        <ScreenHeading title="Finance Buddy" accessory={connected ? (
          <View style={styles.actions}>
            {buddy.sharing && <TextAction label="Stop sharing" onPress={() => buddy.setSharing(false)} />}
            <TextAction label="Privacy" onPress={() => setShowPrivacy(value => !value)} />
            {buddy.messages.length > 0 && <TextAction label="New chat" disabled={busy} onPress={buddy.clearChat} />}
          </View>
        ) : undefined} />
        <Text style={[TYPE.caption, { color: THEME.textSecondary }]}>{month}</Text>
      </View>

      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never" contentContainerStyle={styles.scroll}
        onContentSizeChange={() => {
          if (!showPrivacy && !showAccounts && !showModels && (buddy.pendingQuestion || buddy.messages.length)) {
            scroll.current?.scrollToEnd({ animated: false });
          }
        }}>
        <View style={styles.page}>
          {connected && showPrivacy && (
            <View style={[styles.settings, { backgroundColor: THEME.surface }]}>
              <Text style={[TYPE.body, { color: THEME.textPrimary }]}>{disclosure}</Text>
              <TextAction label="OpenAI privacy policy" link onPress={() => openLink(OPENAI_PRIVACY_URL)} />
            </View>
          )}
          {accounts.length > 0 && (
            <View style={[styles.settings, { backgroundColor: THEME.surface }]}>
              <Text style={[TYPE.label, { color: THEME.textPrimary }]}>
                {connected ? "Using ChatGPT plan" : "ChatGPT accounts"}
              </Text>
              {buddy.connection?.email && (
                <Text selectable style={[TYPE.caption, { color: THEME.textSecondary }]}>{buddy.connection.email}</Text>
              )}
              <View style={styles.actions}>
                <TextAction label={showAccounts ? "Hide accounts" : "Switch account"} disabled={busy}
                  onPress={() => setShowAccounts(value => !value)} />
                <TextAction label="Manage usage" link onPress={() => openLink(CHATGPT_USAGE_URL)} />
                {buddy.connection?.status !== "disconnected" && (
                  <TextAction label="Disconnect" disabled={busy} onPress={() => void buddy.disconnect()} />
                )}
              </View>
              {showAccounts && (
                <>
                  {accounts.map((account, index) => (
                    <TextAction key={account.id} label={`${account.email ?? "ChatGPT account"} · Connection ${index + 1}`}
                      disabled={busy || account.id === buddy.connection?.accountId}
                      onPress={() => { setShowAccounts(false); void buddy.selectAccount(account.id); }} />
                  ))}
                  <TextAction label="Add ChatGPT account" disabled={busy}
                    onPress={() => { setShowAccounts(false); void buddy.connect(true); }} />
                </>
              )}
              {connected && buddy.operation === "connecting" && <TextAction label="Cancel connection" onPress={buddy.cancel} />}
            </View>
          )}
          {!buddy.connection && (
            <View style={styles.group}>
              {buddy.operation === "loading" ? (
                <FundleafLoader color={THEME.primary} size="small" />
              ) : (
                <BrandButton label="Try again" onPress={() => void buddy.reload()} />
              )}
            </View>
          )}
          {buddy.connection && !connected && (
            <View style={[styles.intro, { backgroundColor: THEME.surface }]}>
              <View style={[styles.icon, { backgroundColor: THEME.accentSurface }]}>
                <Feather name="message-circle" size={23} color={THEME.primary} accessible={false} />
              </View>
              <Text accessibilityRole="header" style={[TYPE.section, { color: THEME.textPrimary }]}>
                Ask about your month
              </Text>
              <Text style={[TYPE.body, { color: THEME.textSecondary }]}>
                Get help understanding your spending, finding room to save, and staying within your budgets.
              </Text>
              <Text style={[TYPE.body, { color: THEME.textSecondary }]}>
                {buddy.connection.status === "plan_required"
                  ? "Allow plan usage in ChatGPT to start asking questions."
                  : recovery ? "Check this account’s eligibility again or switch to another ChatGPT account."
                    : "Connect an eligible ChatGPT plan to power your replies. The connection is saved on this device."}
              </Text>
              <BrandButton label={recovery ? "Restore ChatGPT connection" : "Continue with ChatGPT"}
                loading={buddy.operation === "connecting"} loadingLabel="Waiting for ChatGPT…" disabled={busy}
                onPress={() => void buddy.connect()} />
              {buddy.operation === "connecting" && <TextAction label="Cancel connection" onPress={buddy.cancel} />}
              <TextAction label="OpenAI privacy policy" link onPress={() => openLink(OPENAI_PRIVACY_URL)} />
            </View>
          )}
          {connected && (
            <>
              <View style={[styles.settings, { backgroundColor: THEME.surface }]}>
                <Text accessibilityLiveRegion="polite" style={[TYPE.label, { color: THEME.textPrimary }]}>
                  {loadingModels ? "Loading ChatGPT models…" : model?.label ?? "Choose a ChatGPT model"}
                </Text>
                <View style={styles.actions}>
                  {buddy.models.length > 1 && model && (
                    <TextAction label={showModels ? "Hide models" : "Change model"} disabled={busy}
                      onPress={() => setShowModels(value => !value)} />
                  )}
                  <TextAction label="Refresh models" disabled={busy} onPress={() => void buddy.refreshModels()} />
                </View>
                {(showModels || !model) && buddy.models.map(option => (
                  <TextAction key={option.id} label={option.label} disabled={busy || option.id === buddy.model}
                    onPress={() => { buddy.setModel(option.id); setShowModels(false); }} />
                ))}
              </View>
              {!buddy.messages.length && !buddy.pendingQuestion && (
                <>
                  <View style={[styles.settings, { backgroundColor: THEME.surface }]}>
                    <View style={styles.consentRow}>
                      <Text style={[TYPE.label, styles.flex, { color: THEME.textPrimary }]}>Share this month’s summary</Text>
                      <ThemedSwitch accessibilityLabel="Share this month’s summary" value={buddy.sharing}
                        disabled={busy} onValueChange={buddy.setSharing} />
                    </View>
                    <Text style={[TYPE.caption, { color: THEME.textSecondary }]}>
                      {disclosure} Leave out account numbers and other private details.
                    </Text>
                  </View>
                  <View style={styles.group}>
                    <Text accessibilityRole="header" style={[TYPE.label, { color: THEME.textPrimary }]}>Try asking</Text>
                    {PROMPTS.map((prompt) => (
                      <Pressable key={prompt} accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy}
                        style={[styles.prompt, { borderColor: THEME.border, backgroundColor: THEME.surface }]}
                        onPress={() => { buddy.setDraft(prompt); input.current?.focus(); }}>
                        <Text style={[TYPE.body, styles.flex, { color: THEME.textPrimary }]}>{prompt}</Text>
                        <Feather name="arrow-up-right" size={16} color={THEME.primary} accessible={false} />
                      </Pressable>
                    ))}
                  </View>
                </>
              )}
              {buddy.messages.map((message, index) => (
                <View key={`${index}-${message.role}`} style={[
                  styles.message,
                  message.role === "user" ? { alignSelf: "flex-end", backgroundColor: THEME.accentSurface } : { backgroundColor: THEME.surface },
                ]}>
                  <Text style={[TYPE.caption, { color: THEME.textSecondary }]}>
                    {message.role === "user" ? "You" : "Finance Buddy"}
                  </Text>
                  <Text selectable style={[TYPE.body, { color: THEME.textPrimary }]}>{message.content}</Text>
                  {message.truncated && (
                    <Text style={[TYPE.caption, { color: THEME.textSecondary }]}>Reply shortened at the display limit.</Text>
                  )}
                </View>
              ))}
              {!!buddy.pendingQuestion && (
                <>
                  <View style={[styles.message, { alignSelf: "flex-end", backgroundColor: THEME.accentSurface }]}>
                    <Text style={[TYPE.caption, { color: THEME.textSecondary }]}>You</Text>
                    <Text selectable style={[TYPE.body, { color: THEME.textPrimary }]}>{buddy.pendingQuestion}</Text>
                  </View>
                  <View style={styles.thinking}>
                    <FundleafLoader color={THEME.primary} size="small" />
                    <Text accessibilityLiveRegion="polite" style={[TYPE.caption, { color: THEME.textSecondary }]}>
                      {buddy.preview ? "Receiving reply…" : "Preparing your reply…"}
                    </Text>
                    <TextAction label="Cancel reply" onPress={buddy.cancel} />
                  </View>
                  {!!buddy.preview && (
                    <View style={[styles.message, { backgroundColor: THEME.surface }]}>
                      <Text style={[TYPE.body, { color: THEME.textPrimary }]}>{buddy.preview}</Text>
                    </View>
                  )}
                </>
              )}
            </>
          )}
          {(buddy.feedback || linkFailed) && (
            <View accessibilityRole="alert" style={[styles.settings, { backgroundColor: THEME.errorSurface }]}>
              <Text selectable accessibilityLiveRegion="polite" style={[TYPE.body, { color: THEME.danger }]}>
                {linkFailed ? "Couldn’t open that link." : buddy.feedback && FEEDBACK[buddy.feedback]}
              </Text>
              {!linkFailed && buddy.diagnostic && (
                <Text selectable style={[TYPE.caption, { color: THEME.textSecondary }]}>
                  {buddy.diagnostic.status === 200 ? "Model catalog" : `HTTP ${buddy.diagnostic.status}`}
                  {buddy.diagnostic.requestId ? ` · Request ${buddy.diagnostic.requestId}` : ""}
                </Text>
              )}
              {(buddy.feedback === "limit" || buddy.feedback === "remote_revocation") && (
                <TextAction label={buddy.feedback === "limit" ? "Open ChatGPT usage" : "Open ChatGPT settings"} link
                  onPress={() => openLink(buddy.feedback === "limit" ? CHATGPT_USAGE_URL : CHATGPT_CONNECTIONS_URL)} />
              )}
              {buddy.feedback === "limit" && <TextAction label="I’ve reviewed my usage" onPress={buddy.resetFeedback} />}
            </View>
          )}
        </View>
      </ScrollView>

      {connected && (
        <View style={[styles.page, styles.composer, { borderTopColor: THEME.border }]}>
          <View style={styles.composerRow}>
            <TextInput ref={input} accessibilityLabel="Question for Finance Buddy" value={buddy.draft}
              onChangeText={buddy.setDraft} maxLength={MAX_QUESTION_LENGTH} multiline editable={!busy}
              placeholder="Ask about this month…" placeholderTextColor={THEME.placeholderText}
              style={[TYPE.body, styles.input, { color: THEME.textPrimary,
                borderColor: THEME.border, backgroundColor: THEME.inputBackground }]} />
            <Pressable accessibilityRole="button" accessibilityLabel="Send question"
              accessibilityState={{ disabled: !canSend }} disabled={!canSend}
              onPress={() => void buddy.send()} style={[styles.send, {
                backgroundColor: canSend ? THEME.primary : THEME.disabledBackground,
              }]}>
              <Feather name="arrow-up" size={22} color={canSend ? THEME.onPrimary : THEME.textDisabled} accessible={false} />
            </Pressable>
          </View>
          <Text style={[TYPE.caption, { color: THEME.textSecondary }]}>
            {buddy.sharing ? "For budgeting guidance. Check important figures in Fundleaf." : "Enable monthly summary sharing to send a question."}
          </Text>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

export default function BuddyScreen() {
  const { THEME } = useTheme();
  const owner = useUser()?.id;
  const generation = sessionGeneration();
  const [period, setPeriod] = useState(currentBuddyMonth);

  useEffect(() => {
    const update = () => setPeriod((previous) => {
      const next = currentBuddyMonth();
      return previous.currentMonth === next.currentMonth && previous.currentYear === next.currentYear ? previous : next;
    });
    const timer = setInterval(update, 30_000);
    const listener = AppState.addEventListener("change", (status) => {
      if (status === "active") update();
    });
    return () => { clearInterval(timer); listener.remove(); };
  }, []);

  if (!isBuddyTabEnabled) return null;

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={[styles.flex, { backgroundColor: THEME.background }]}>
      {nativeBuddyAuth && owner ? (
        <BuddyConversation key={`${owner}-${generation}-${period.currentYear}-${period.currentMonth}`}
          owner={owner} generation={generation} period={period} />
      ) : (
        <View style={[styles.page, styles.header]}>
          <ScreenHeading title="Finance Buddy" />
          <Text style={[TYPE.body, { color: THEME.textSecondary }]}>
            Use the latest Fundleaf Android or iOS build to connect your ChatGPT plan.
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { width: "100%", maxWidth: BRAND.pageWidth, alignSelf: "center", paddingHorizontal: BRAND.gutter },
  header: { paddingTop: BRAND.spacing.sm, paddingBottom: BRAND.spacing.md, borderBottomWidth: StyleSheet.hairlineWidth },
  scroll: { paddingTop: BRAND.spacing.md },
  group: { gap: BRAND.spacing.sm, marginBottom: BRAND.spacing.md },
  intro: { borderRadius: BRAND.radius.card, padding: BRAND.spacing.lg, gap: BRAND.spacing.md, marginBottom: BRAND.spacing.md },
  icon: {
    width: 46, height: 46, borderRadius: 16, alignItems: "center", justifyContent: "center",
  },
  settings: {
    borderRadius: BRAND.radius.input, padding: BRAND.spacing.md, gap: BRAND.spacing.xs, marginBottom: BRAND.spacing.md,
  },
  action: { minHeight: BRAND.touchTarget, justifyContent: "center", alignSelf: "flex-start" },
  actions: { flexDirection: "row", flexWrap: "wrap", columnGap: BRAND.spacing.lg },
  consentRow: { flexDirection: "row", alignItems: "center", gap: BRAND.spacing.md },
  prompt: {
    minHeight: BRAND.touchTarget, borderWidth: 1, borderRadius: BRAND.radius.input,
    padding: BRAND.spacing.sm, paddingHorizontal: BRAND.spacing.md, gap: BRAND.spacing.sm,
    flexDirection: "row", alignItems: "center",
  },
  message: {
    maxWidth: "96%", padding: BRAND.spacing.md, borderRadius: BRAND.radius.input,
    gap: BRAND.spacing.xs, marginBottom: BRAND.spacing.sm,
  },
  thinking: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: BRAND.spacing.sm },
  composer: {
    paddingTop: BRAND.spacing.sm, paddingBottom: BRAND.spacing.sm,
    gap: BRAND.spacing.xs, borderTopWidth: StyleSheet.hairlineWidth,
  },
  composerRow: { flexDirection: "row", alignItems: "flex-end", gap: BRAND.spacing.sm },
  input: {
    flex: 1, minHeight: BRAND.touchTarget, maxHeight: 112,
    borderWidth: 1, borderRadius: BRAND.radius.input, paddingHorizontal: BRAND.spacing.md, paddingVertical: 10,
  },
  send: {
    width: BRAND.touchTarget, height: BRAND.touchTarget, borderRadius: BRAND.radius.input,
    alignItems: "center", justifyContent: "center",
  },
});
