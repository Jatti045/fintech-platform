package com.fintechapp.fintech_api.controller;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fintechapp.fintech_api.infrastructure.DatabaseReadiness;
import org.springframework.jdbc.core.JdbcTemplate;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

@ExtendWith(MockitoExtension.class)
class HealthControllerTest {
  @Mock private JdbcTemplate jdbc;

  @Test
  void readinessReportsAvailabilityWithoutReturningDatabaseDetails() throws Exception {
    when(jdbc.queryForObject("SELECT 1", Integer.class)).thenReturn(1).thenThrow(new IllegalStateException("private"));
    var mvc = MockMvcBuilders.standaloneSetup(new HealthController(new DatabaseReadiness(jdbc))).build();
    mvc.perform(get("/api/health/ready")).andExpect(status().isOk());
    mvc.perform(get("/api/health/ready")).andExpect(status().isServiceUnavailable())
        .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.content().string(""));
  }

  @Test
  void databaseFailureRetainsProbeEnvelopeWithoutExposingTheException() throws Exception {
    when(jdbc.queryForObject("SELECT 1", Integer.class)).thenThrow(new IllegalStateException("synthetic private database detail"));

    MockMvcBuilders.standaloneSetup(new HealthController(new DatabaseReadiness(jdbc)))
        .build()
        .perform(get("/api/health"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.success").value(false))
        .andExpect(jsonPath("$.message").value("API is running but database connection failed."));
  }
}
