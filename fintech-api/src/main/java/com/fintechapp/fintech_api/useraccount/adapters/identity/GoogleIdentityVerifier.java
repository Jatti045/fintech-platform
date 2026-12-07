package com.fintechapp.fintech_api.useraccount.adapters.identity;

import com.fintechapp.fintech_api.useraccount.application.AccountAuthentication.GoogleIdentity;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import java.io.IOException;
import java.security.GeneralSecurityException;
import java.util.Optional;
import org.springframework.stereotype.Component;

@Component
public class GoogleIdentityVerifier {
  private final GoogleIdTokenVerifier verifier;

  public GoogleIdentityVerifier(GoogleIdTokenVerifier verifier) {
    this.verifier = verifier;
  }

  public Optional<GoogleIdentity> verify(String idToken)
      throws GeneralSecurityException, IOException {
    var token = verifier.verify(idToken);
    if (token == null) {
      return Optional.empty();
    }
    var payload = token.getPayload();
    if (!Boolean.TRUE.equals(payload.getEmailVerified())
        || payload.getEmail() == null
        || payload.getEmail().isBlank()
        || payload.getSubject() == null
        || payload.getSubject().isBlank()) {
      return Optional.empty();
    }
    String name = payload.get("name") instanceof String value ? value : null;
    return Optional.of(new GoogleIdentity(payload.getSubject(), payload.getEmail(), name));
  }
}
