package com.fintechapp.fintech_api.banking.domain;

import java.util.Locale;
import java.util.regex.Pattern;

public record ConnectionAccess(boolean sandbox, String liveOwner) {
  private static final Pattern UUID =
      Pattern.compile("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");

  public ConnectionAccess {
    liveOwner = liveOwner == null ? "" : liveOwner.strip().toLowerCase(Locale.ROOT);
    if (!UUID.matcher(liveOwner).matches()) liveOwner = null;
  }

  public boolean allows(String owner) {
    return sandbox || (liveOwner != null && liveOwner.equals(owner));
  }
}
