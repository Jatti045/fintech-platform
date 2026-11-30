import React from "react";
import { router } from "expo-router";
import ProfileSectionHeader from "@/components/profile/ProfileSectionHeader";
import SettingsList from "@/components/profile/SettingsList";
import { useTheme } from "@/hooks/useRedux";

export default function BuddyProfileSettings() {
  const { THEME } = useTheme();
  return (
    <>
      <ProfileSectionHeader title="Finance Buddy" />
      <SettingsList THEME={THEME} items={[{
        title: "Manage ChatGPT connection",
        icon: "chatbubble-outline",
        onPress: () => router.navigate("/(tabs)/buddy"),
      }]} />
    </>
  );
}
