export interface NativeBankLink {
  prepare(): PreparedBankLink;
}

export interface PreparedBankLink {
  open(
    token: string,
    callbacks: {
      success: (publicToken: string) => void | Promise<void>;
      exit: () => void;
    },
    isCurrent: () => boolean,
  ): Promise<void>;
}

export class NativeBankLinkUnavailable extends Error {
  constructor(readonly missingModule: boolean, message: string) {
    super(message);
  }
}

/** Own the lifetime of a single native session, including late or duplicate callbacks. */
export async function openBankLink(
  native: NativeBankLink,
  loadToken: () => Promise<string>,
  isCurrent: () => boolean,
  complete: (publicToken: string) => void | Promise<void>,
  cancel: () => void,
): Promise<void> {
  const session = native.prepare();
  const token = await loadToken();
  if (!isCurrent()) return;

  let settled = false;
  await session.open(token, {
    success: async (publicToken) => {
      if (settled || !isCurrent()) return;
      settled = true;
      await complete(publicToken);
    },
    exit: () => {
      if (settled || !isCurrent()) return;
      settled = true;
      cancel();
    },
  }, isCurrent);
}
