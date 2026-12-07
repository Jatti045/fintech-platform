package com.fintechapp.fintech_api.exception;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import com.fintechapp.fintech_api.security.TokenAuthenticationException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

class GlobalExceptionHandlerTest {

  private MockMvc mockMvc;

  @BeforeEach
  void setUp() {
    mockMvc =
        MockMvcBuilders.standaloneSetup(new TestController())
            .setControllerAdvice(new GlobalExceptionHandler())
            .build();
  }

  @Test
  void returnsConfiguredStatusForTokenAuthenticationException() throws Exception {
    mockMvc
        .perform(get("/test-errors/token"))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.success").value(false))
        .andExpect(jsonPath("$.message").value("Invalid token."));
  }

  @Test
  void returnsBadRequestForIllegalArgumentException() throws Exception {
    mockMvc
        .perform(get("/test-errors/illegal-argument"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.success").value(false))
        .andExpect(jsonPath("$.message").value("Invalid amount."));
  }

  @Test
  void returnsBadRequestForUnreadableJsonPayload() throws Exception {
    mockMvc
        .perform(
            post("/test-errors/payload")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"amount\":}"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.success").value(false))
        .andExpect(jsonPath("$.message").value("Invalid request payload."));
  }

  @Test
  void returnsInternalServerErrorForUnhandledException() throws Exception {
    mockMvc
        .perform(get("/test-errors/unexpected"))
        .andExpect(status().isInternalServerError())
        .andExpect(jsonPath("$.success").value(false))
        .andExpect(jsonPath("$.message").value("An unexpected error occurred."));
  }

  @Test
  void returnsConflictForStaleAccountUpdates() throws Exception {
    mockMvc
        .perform(get("/test-errors/conflict"))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.message").value("Account changed. Please reload and try again."));
  }

  @Test
  void requestFailureDoesNotLogExceptionTextOrCause() {
    Logger logger = (Logger) LoggerFactory.getLogger(GlobalExceptionHandler.class);
    var events = new ListAppender<ILoggingEvent>();
    events.start();
    logger.addAppender(events);
    try {
      new GlobalExceptionHandler()
          .handleUnexpectedException(
              new IllegalStateException("synthetic-credential-in-exception"));
      var event = events.list.get(0);
      assertFalse(event.getFormattedMessage().contains("synthetic-credential"));
      assertNull(event.getThrowableProxy());
    } finally {
      logger.detachAppender(events);
      events.stop();
    }
  }

  @RestController
  @RequestMapping("/test-errors")
  static class TestController {

    @GetMapping("/conflict")
    String conflict() {
      throw new org.springframework.dao.OptimisticLockingFailureException("Stale account");
    }

    @GetMapping("/token")
    String token() {
      throw new TokenAuthenticationException(HttpStatus.UNAUTHORIZED, "Invalid token.");
    }

    @GetMapping("/illegal-argument")
    String illegalArgument() {
      throw new IllegalArgumentException("Invalid amount.");
    }

    @PostMapping("/payload")
    String payload(@RequestBody PayloadRequest request) {
      return request.amount();
    }

    @GetMapping("/unexpected")
    String unexpected() {
      throw new RuntimeException("Boom");
    }
  }

  record PayloadRequest(String amount) {}
}
