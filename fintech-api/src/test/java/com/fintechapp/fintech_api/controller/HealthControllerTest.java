package com.fintechapp.fintech_api.controller;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fintechapp.fintech_api.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

@ExtendWith(MockitoExtension.class)
class HealthControllerTest {
  @Mock private UserRepository users;
  @InjectMocks private HealthController controller;

  @Test
  void databaseFailureRetainsProbeEnvelopeWithoutExposingTheException() throws Exception {
    when(users.count()).thenThrow(new IllegalStateException("synthetic private database detail"));

    MockMvcBuilders.standaloneSetup(controller)
        .build()
        .perform(get("/api/health"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.success").value(false))
        .andExpect(jsonPath("$.message").value("API is running but database connection failed."));
  }
}
