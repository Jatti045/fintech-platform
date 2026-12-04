import type * as PlaidSdk from "react-native-plaid-link-sdk";
import { NativeBankLinkUnavailable, type NativeBankLink } from "./nativeBankLink";

export const plaidNativeBankLink: NativeBankLink = {
  prepare() {
    // The SDK resolves its native TurboModule on import. Only load it on user action.
    let sdk: typeof PlaidSdk;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      sdk = require("react-native-plaid-link-sdk") as typeof PlaidSdk;
    } catch (error: unknown) {
      throw new NativeBankLinkUnavailable(
        true,
        error instanceof Error ? error.message : "native module missing",
      );
    }
    const createSession = sdk?.createPlaidLinkSession;
    if (typeof createSession !== "function") {
      throw new NativeBankLinkUnavailable(
        false,
        "The installed app was built without the Plaid SDK. Rebuild and reinstall the development client.",
      );
    }

    return {
      async open(token, callbacks, isCurrent) {
        const handler = await createSession({
          token,
          onSuccess: ({ publicToken }) => callbacks.success(publicToken),
          onExit: callbacks.exit,
          onEvent: () => {},
        });
        if (isCurrent()) await handler.open();
      },
    };
  },
};
