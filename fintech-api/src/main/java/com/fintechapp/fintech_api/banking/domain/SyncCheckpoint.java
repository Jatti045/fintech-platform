package com.fintechapp.fintech_api.banking.domain;

/** Provider-owned bytes represented as text. Only the provider may interpret the value. */
public record SyncCheckpoint(String value) {
  @Override
  public String toString() {
    return "[checkpoint]";
  }
}
