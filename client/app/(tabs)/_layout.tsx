import React from "react";
import { Tabs } from "expo-router";
import FundleafTabBar from "@/components/navigation/FundleafTabBar";
import "@/global.css";
import { useTheme } from "@/hooks/useRedux";
import { View } from "react-native";
import { useNotificationOnboarding } from "@/hooks/useNotificationOnboarding";
import NotificationOnboardingModal from "@/components/onboarding/NotificationOnboardingModal";
import { useBankStatusPolling } from "@/hooks/plaid/useBankStatusPolling";
import PlaidStatusBanner from "@/components/plaid/PlaidStatusBanner";
import { isBuddyTabEnabled } from "@/features/buddy/config";
import AppearanceRipple from "@/components/profile/AppearanceRipple";
import BuddySessionProvider from "@/features/buddy/BuddySession";

export default function TabsLayout() {
  useBankStatusPolling();
  const { THEME } = useTheme();
  const notificationOnboarding = useNotificationOnboarding();

  return (
    <AppearanceRipple>
      <BuddySessionProvider>
        <View style={{ flex: 1, backgroundColor: THEME.background }}>
          <Tabs
            tabBar={(props) => <FundleafTabBar {...props} />}
            screenOptions={{ headerShown: false, tabBarHideOnKeyboard: true }}
          >
            <Tabs.Screen name="index" options={{ title: "Home", tabBarAccessibilityLabel: "Home" }} />
            <Tabs.Screen name="transaction" options={{ title: "Transactions", tabBarAccessibilityLabel: "Transactions" }} />
            <Tabs.Screen name="budget" options={{ title: "Budgets", tabBarAccessibilityLabel: "Budgets" }} />
            <Tabs.Protected guard={isBuddyTabEnabled}>
              <Tabs.Screen name="buddy" options={{ title: "Finance Buddy", tabBarAccessibilityLabel: "Finance Buddy" }} />
            </Tabs.Protected>
            <Tabs.Screen name="profile" options={{ title: "Profile", tabBarAccessibilityLabel: "Profile" }} />

            {/* One-time, optional notification prompt after account creation. */}
            <NotificationOnboardingModal
              visible={notificationOnboarding.visible}
              onEnable={() => {
                void notificationOnboarding.handleEnable();
              }}
              onDecline={() => {
                void notificationOnboarding.handleDecline();
              }}
            />
          </Tabs>

          <PlaidStatusBanner preview={__DEV__} />
        </View>
      </BuddySessionProvider>
    </AppearanceRipple>
  );
}
