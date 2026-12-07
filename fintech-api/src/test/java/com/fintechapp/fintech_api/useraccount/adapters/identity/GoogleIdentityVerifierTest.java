package com.fintechapp.fintech_api.useraccount.adapters.identity;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class GoogleIdentityVerifierTest {
  private final GoogleIdTokenVerifier sdk = mock(GoogleIdTokenVerifier.class);
  private final GoogleIdentityVerifier verifier = new GoogleIdentityVerifier(sdk);

  // Compact synthetic token. The SDK verifier is mocked and no network call is made.
  private static final String TOKEN =
      syntheticToken("{\"aud\":\"test-client\",\"iat\":1,\"exp\":2}");

  @BeforeEach
  void configureParser() {
    when(sdk.getJsonFactory()).thenReturn(GsonFactory.getDefaultInstance());
  }

  @Test
  void requiresVerifiedEmailAndSubjectBeforeReturningIdentity() throws Exception {
    var claims = new GoogleIdToken.Payload().setEmail("Owner@example.test");
    when(sdk.verify(any(GoogleIdToken.class)))
        .thenAnswer(invocation -> {
          GoogleIdToken token = invocation.getArgument(0);
          token.getPayload().putAll(claims);
          return true;
        });
    assertTrue(verifier.verify(TOKEN).isEmpty());

    claims.setEmailVerified(true);
    assertTrue(verifier.verify(TOKEN).isEmpty());

    claims.setSubject("stable-subject");
    claims.setEmail(null);
    assertTrue(verifier.verify(TOKEN).isEmpty());

    claims.setEmail("Owner@example.test");
    var identity = verifier.verify(TOKEN).orElseThrow();
    assertEquals("stable-subject", identity.subject());
    assertEquals("Owner@example.test", identity.email());
    assertNull(identity.displayName());
  }

  @Test
  void rejectsSdkVerificationFailure() throws Exception {
    assertTrue(verifier.verify(TOKEN).isEmpty());
  }

  @Test
  void malformedTokenEndsBeforeSignatureVerification() throws Exception {
    assertTrue(verifier.verify("malformed-token").isEmpty());
    assertTrue(verifier.verify(syntheticToken("not-json")).isEmpty());
    verify(sdk, never()).verify(any(GoogleIdToken.class));
  }

  @Test
  void rejectsMalformedClaimsUsingTheRealSdkVerifier() throws Exception {
    var sdkVerifier =
        new GoogleIdTokenVerifier.Builder(new NetHttpTransport(), GsonFactory.getDefaultInstance())
            .setAudience(List.of("test-client"))
            .build();
    var realVerifier = new GoogleIdentityVerifier(sdkVerifier);
    String issuer = "\"iss\":\"https://accounts.google.com\",";
    assertTrue(
        realVerifier
            .verify(syntheticToken("{" + issuer + "\"aud\":\"test-client\",\"iat\":1}"))
            .isEmpty());
    assertTrue(
        realVerifier
            .verify(syntheticToken("{" + issuer + "\"aud\":\"test-client\",\"exp\":4102444800}"))
            .isEmpty());
    assertTrue(
        realVerifier
            .verify(syntheticToken("{" + issuer + "\"aud\":123,\"iat\":1,\"exp\":4102444800}"))
            .isEmpty());
  }

  @Test
  void providerFailureRemainsDistinctFromMalformedInput() throws Exception {
    when(sdk.verify(any(GoogleIdToken.class))).thenThrow(new IOException("provider unavailable"));
    assertThrows(IOException.class, () -> verifier.verify(TOKEN));
  }

  private static String syntheticToken(String claims) {
    String payload =
        Base64.getUrlEncoder()
            .withoutPadding()
            .encodeToString(claims.getBytes(StandardCharsets.UTF_8));
    return "eyJhbGciOiJSUzI1NiJ9." + payload + ".c2ln";
  }
}
