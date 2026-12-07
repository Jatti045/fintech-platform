package com.fintechapp.fintech_api.useraccount.application.ports;

@FunctionalInterface
public interface SessionTokenIssuer {
  String issue(String accountId, String email, long sessionVersion);
}
