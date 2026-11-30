package com.fintechapp.fintech_api.buddy.infrastructure.web;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class BuddyAvailabilityController {
  public record Availability(boolean enabled) {}

  private final boolean enabled;

  public BuddyAvailabilityController(@Value("${app.buddy.enabled:false}") boolean enabled) {
    this.enabled = enabled;
  }

  @GetMapping("/api/buddy/availability")
  public ResponseEntity<Availability> availability() {
    return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new Availability(enabled));
  }
}
