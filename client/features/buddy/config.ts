import { Platform } from "react-native";

export const isBuddyBuildEnabled =
  (Platform.OS === "android" || Platform.OS === "ios") &&
  process.env.EXPO_PUBLIC_FINANCE_BUDDY_ENABLED === "true";

export const isBuddyTabEnabled =
  isBuddyBuildEnabled || (Platform.OS === "web" && __DEV__ && process.env.EXPO_PUBLIC_BUDDY_PREVIEW === "true");

export const CHATGPT_USAGE_URL = "https://chatgpt.com/#settings/usage";
export const CHATGPT_CONNECTIONS_URL = "https://chatgpt.com/#settings/ConnectedApps";
export const OPENAI_PRIVACY_URL = "https://openai.com/policies/privacy-policy/";
export const BUDDY_PROFILE_SECTION = "finance-buddy";
