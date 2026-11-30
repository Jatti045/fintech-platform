package com.fintechapp.fintech_api.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

import com.fintechapp.fintech_api.buddy.infrastructure.web.BuddyAvailabilityController;
import com.fintechapp.fintech_api.dto.auth.AuthenticatedUser;
import com.fintechapp.fintech_api.service.MonthlyInsightService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

class BuddyReleaseControlsTest {

  @Test
  void availabilityUsesTheRuntimeSwitchAndDisablesCaching() {
    var disabled = new BuddyAvailabilityController(false).availability();
    var enabled = new BuddyAvailabilityController(true).availability();

    assertEquals(new BuddyAvailabilityController.Availability(false), disabled.getBody());
    assertEquals("no-store", disabled.getHeaders().getCacheControl());
    assertEquals(new BuddyAvailabilityController.Availability(true), enabled.getBody());
  }

  @Test
  void disabledLegacyRoutesNeverGenerateOrReadAReport() {
    var service = mock(MonthlyInsightService.class);
    var controller = new InsightController(service, false);
    var auth = new AuthenticatedUser("user-id", "name@example.invalid", 0);
    var body = new ObjectMapper().readTree("{\"year\":2026,\"month\":10}");

    assertEquals(
        HttpStatus.NOT_FOUND,
        assertThrows(ResponseStatusException.class, () -> controller.generate(auth, body))
            .getStatusCode());
    assertEquals(
        HttpStatus.NOT_FOUND,
        assertThrows(ResponseStatusException.class, () -> controller.legacyGenerate(auth, 10, 2026))
            .getStatusCode());
    verifyNoInteractions(service);
  }
}
