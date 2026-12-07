package com.fintechapp.fintech_api.banking.infrastructure.web;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.fintechapp.fintech_api.banking.application.ports.ProviderFailure;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

class BankingHttpErrorsTest {
  @Test
  void providerFailureHasStableStatusAndPublicReason() {
    var exception =
        assertThrows(
            ResponseStatusException.class,
            () ->
                BankingHttpErrors.translate(
                    () -> {
                      throw new ProviderFailure(
                          ProviderFailure.Kind.RETRYABLE, "TEST", "synthetic private response body");
                    }));
    assertEquals(HttpStatus.BAD_GATEWAY, exception.getStatusCode());
    assertEquals("Bank provider request failed.", exception.getReason());
    assertNull(exception.getCause());
  }
}
