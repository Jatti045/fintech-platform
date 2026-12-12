package com.fintechapp.fintech_api.integration.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fintechapp.fintech_api.integration.support.BaseIntegrationTest;
import com.fintechapp.fintech_api.model.TransactionType;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class LedgerToolsIntegrationTest extends BaseIntegrationTest {
  @Autowired EntityManager em;
  private static final Instant JAN = Instant.parse("2026-01-01T00:00:00Z");
  private static final String CSV = "/api/transactions/export?from=2026-01-01&through=2026-01-31";
  private static final String REVIEW = "/api/transactions/review";

  @Test
  void csvOnlyIncludesOwnedUtcRowsAndEscapesSpreadsheetText() throws Exception {
    mockMvc.perform(get(CSV)).andExpect(status().isUnauthorized());
    var a = createUser("csv-a@example.invalid", "Password123!", "csva");
    var b = createUser("csv-b@example.invalid", "Password123!", "csvb");
    var refund = createTransaction(a, null, "  =SUM(1,2)\"x", JAN, "Food", TransactionType.EXPENSE, -1.125);
    refund.setOriginalAmount(2.005);
    refund.setOriginalCurrency("CAD");
    refund.setBaseCurrency("USD");
    var move = createTransaction(a, null, "movement", JAN.plusSeconds(2678399), "Food", TransactionType.EXPENSE, 2);
    move.setTransfer(true);
    createTransaction(a, null, "excluded", JAN.plusSeconds(2678400), "Food", TransactionType.EXPENSE, 3);
    createTransaction(b, null, "private", JAN, "Food", TransactionType.EXPENSE, 4);
    em.flush();
    String body = mockMvc.perform(get(CSV).header(authHeaderName(), authHeader(a)))
        .andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
        .andReturn().getResponse().getContentAsString();
    assertEquals(3, body.lines().count());
    assertTrue(body.contains("\"'  =SUM(1,2)\"\"x\""));
    assertTrue(body.contains("-1.125,\"USD\",2.005,\"CAD\",false,false,true"));
    assertTrue(body.contains("movement"));
    assertFalse(body.contains("excluded") || body.contains("private"));
    mockMvc.perform(get("/api/transactions/export?from=2026-02-01&through=2026-01-31")
        .header(authHeaderName(), authHeader(a))).andExpect(status().isBadRequest());
    mockMvc.perform(get("/api/transactions").header(authHeaderName(), authHeader(a))
        .param("ledgerKind","spending").param("category","food").param("currentMonth","0")
        .param("currentYear","2026")).andExpect(status().isOk())
        .andExpect(jsonPath("$.data.transaction.length()").value(1))
        .andExpect(jsonPath("$.data.transaction[0].amount").value(-1.125));
  }

  @Test
  void reviewRevalidatesSelectionBeforeWritingAnyRows() throws Exception {
    var owner = createUser("bulk@example.invalid", "Password123!", "review");
    var target = createBudget(owner, "Food", 500, JAN);
    var item = createTransaction(owner, null, "Cafe", JAN, "Other", TransactionType.EXPENSE, 15);
    item.setPlaidTransactionId("fixture-review");
    item.setPlaidPending(false);
    var pending = createTransaction(owner, null, "Pending", JAN, "Other", TransactionType.EXPENSE, 5);
    pending.setPlaidTransactionId("fixture-pending");
    pending.setPlaidPending(true);
    em.flush();
    var result = mockMvc.perform(get(REVIEW).param("month","2026-01-01")
        .header(authHeaderName(), authHeader(owner))).andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(1)).andReturn().getResponse().getContentAsString();
    var revision = objectMapper.readTree(result).get(0).get("revision").asText();
    var row = Map.of("id", item.getId(), "revision", revision);
    var stale = Map.of("id", pending.getId(), "revision", revision);
    mockMvc.perform(post(REVIEW).header(authHeaderName(), authHeader(owner)).contentType(json())
        .content(asJson(Map.of("month","2026-01-01","category","Food","budgetId",target.getId(),
            "rows",List.of(row,stale))))).andExpect(status().isConflict());
    em.flush();
    em.clear();
    assertNull(transactionRepository.findById(item.getId()).orElseThrow().getBudget());
  }

  @Test
  void reviewAppliesAnOwnedPostedExpenseWithItsBudget() throws Exception {
    var owner = createUser("posted@example.invalid", "Password123!", "posted");
    var target = createBudget(owner, "Food", 500, JAN);
    var item = createTransaction(owner, null, "Cafe", JAN, "Uncategorized", TransactionType.EXPENSE, 15);
    item.setPlaidTransactionId("fixture-posted");
    item.setPlaidPending(false);
    em.flush();
    var result = mockMvc.perform(get(REVIEW).param("month","2026-01-01")
        .header(authHeaderName(), authHeader(owner))).andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(1)).andReturn().getResponse().getContentAsString();
    var revision = objectMapper.readTree(result).get(0).get("revision").asText();
    mockMvc.perform(post(REVIEW).header(authHeaderName(), authHeader(owner)).contentType(json())
        .content(asJson(Map.of("month","2026-01-01","category","Food","budgetId",target.getId(),
            "rows", List.of(Map.of("id",item.getId(),"revision",revision)))))).andExpect(status().isNoContent());
    em.flush();
    em.clear();
    assertEquals("Food", transactionRepository.findById(item.getId()).orElseThrow().getCategoryOverride());
    assertEquals(15.0, budgetRepository.findById(target.getId()).orElseThrow().getSpent());
  }
}
