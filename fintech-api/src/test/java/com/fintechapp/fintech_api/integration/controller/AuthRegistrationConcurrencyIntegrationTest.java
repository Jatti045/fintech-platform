package com.fintechapp.fintech_api.integration.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.fintechapp.fintech_api.integration.support.BaseIntegrationTest;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Transactional(propagation = Propagation.NOT_SUPPORTED)
class AuthRegistrationConcurrencyIntegrationTest extends BaseIntegrationTest {
  @Test
  void concurrentSignupsCommitOneAccountAndReturnTheDuplicateContract() throws Exception {
    String email = "concurrent-" + UUID.randomUUID() + "@example.test";
    var barrier = new CyclicBarrier(2);
    var executor = Executors.newFixedThreadPool(2);
    try {
      String body =
          asJson(
              Map.of(
                  "email",
                  email,
                  "username",
                  "Owner",
                  "password",
                  "TestPassword123",
                  "confirmPassword",
                  "TestPassword123"));
      Callable<org.springframework.mock.web.MockHttpServletResponse> register =
          () -> {
            barrier.await(10, TimeUnit.SECONDS);
            return mockMvc
                .perform(post("/api/auth/register").contentType(json()).content(body))
                .andReturn()
                .getResponse();
          };

      var first = executor.submit(register);
      var second = executor.submit(register);
      var responses = List.of(first.get(15, TimeUnit.SECONDS), second.get(15, TimeUnit.SECONDS));
      assertEquals(List.of(201, 400), responses.stream().map(r -> r.getStatus()).sorted().toList());
      var rejected = responses.stream().filter(r -> r.getStatus() == 400).findFirst().orElseThrow();
      assertEquals(
          "User already exists.",
          objectMapper.readTree(rejected.getContentAsString()).path("message").asString());
      assertTrue(userRepository.findByEmail(email).isPresent());
    } finally {
      executor.shutdownNow();
      userRepository.findByEmail(email).ifPresent(userRepository::delete);
    }
  }
}
