package com.fintechapp.fintech_api.useraccount.adapters.identity;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import org.junit.jupiter.api.Test;

class GoogleIdentityVerifierTest {
  private final GoogleIdTokenVerifier sdk = mock(GoogleIdTokenVerifier.class);
  private final GoogleIdentityVerifier verifier = new GoogleIdentityVerifier(sdk);

  @Test
  void requiresVerifiedEmailAndSubjectBeforeReturningIdentity() throws Exception {
    var token = mock(GoogleIdToken.class);
    var claims = new GoogleIdToken.Payload().setEmail("Owner@example.test");
    when(sdk.verify("synthetic")).thenReturn(token);
    when(token.getPayload()).thenReturn(claims);
    assertTrue(verifier.verify("synthetic").isEmpty());

    claims.setEmailVerified(true);
    assertTrue(verifier.verify("synthetic").isEmpty());

    claims.setSubject("stable-subject");
    claims.setEmail(null);
    assertTrue(verifier.verify("synthetic").isEmpty());

    claims.setEmail("Owner@example.test");
    var identity = verifier.verify("synthetic").orElseThrow();
    assertEquals("stable-subject", identity.subject());
    assertEquals("Owner@example.test", identity.email());
    assertNull(identity.displayName());
  }

  @Test
  void rejectsSdkVerificationFailure() throws Exception {
    assertTrue(verifier.verify("synthetic").isEmpty());
  }
}
