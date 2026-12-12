package com.fintechapp.fintech_api.controller;

import com.fintechapp.fintech_api.infrastructure.DatabaseReadiness;
import com.fintechapp.fintech_api.dto.common.ApiMessageResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/health")
public class HealthController {
  private final DatabaseReadiness database;

  public HealthController(DatabaseReadiness database) {
    this.database = database;
  }

  @GetMapping("/ready")
  public ResponseEntity<Void> ready() {
    return ResponseEntity.status(database.available() ? 200 : 503).build();
  }

  @GetMapping
  public ApiMessageResponse getHealth() {
    return database.available()
        ? new ApiMessageResponse(true, "API is healthy. Database connection is functional.")
        : new ApiMessageResponse(false, "API is running but database connection failed.");
  }
}
