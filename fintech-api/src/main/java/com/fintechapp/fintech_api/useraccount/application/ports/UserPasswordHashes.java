package com.fintechapp.fintech_api.useraccount.application.ports;

public interface UserPasswordHashes {
  boolean matches(String password, String passwordHash);

  String encode(String password);
}
