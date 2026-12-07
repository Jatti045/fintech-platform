package com.fintechapp.fintech_api.useraccount.domain;

/** Version of the disclosure authorizing server-generated insights. */
public final class InsightsDisclosure {
  public static final String CURRENT_VERSION = "1";

  private InsightsDisclosure() {}

  public static boolean isCurrent(String version) {
    return CURRENT_VERSION.equals(version);
  }
}
