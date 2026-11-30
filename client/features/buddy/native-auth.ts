import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

type NativeBuddyAuth = {
  startCallback(state: string): Promise<number>;
  takeCallback(state: string): string | null;
  stopCallback(state: string): void;
  verifyRsaSha256(n: string, e: string, input: string, signature: string): Promise<boolean>;
};

export const nativeBuddyAuth = Platform.OS === "android" || Platform.OS === "ios"
  ? requireOptionalNativeModule<NativeBuddyAuth>("FundleafBuddyAuth")
  : null;
