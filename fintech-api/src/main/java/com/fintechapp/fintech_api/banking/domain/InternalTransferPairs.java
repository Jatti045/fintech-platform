package com.fintechapp.fintech_api.banking.domain;

import com.fintechapp.fintech_api.banking.domain.ImportedTransaction.AccountKind;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

public final class InternalTransferPairs {
  public record Leg(
      String id,
      String account,
      boolean expense,
      String currency,
      double amount,
      LocalDate postedDate,
      boolean repayment,
      String accountKind) {}

  private record Amount(String currency, BigDecimal value) {}

  private InternalTransferPairs() {}

  /** Match only mutually unique opposing legs on different accounts. */
  public static Set<String> find(List<Leg> candidates) {
    Map<Amount, List<Leg>> buckets = new HashMap<>();
    for (var leg : candidates) {
      var key =
          new Amount(
              leg.currency().trim().toUpperCase(Locale.ROOT),
              BigDecimal.valueOf(leg.amount()).stripTrailingZeros());
      buckets.computeIfAbsent(key, ignored -> new ArrayList<>()).add(leg);
    }

    Set<String> matched = new HashSet<>();
    for (var bucket : buckets.values()) {
      Map<String, List<Leg>> possible = new HashMap<>();
      for (var a : bucket) {
        List<Leg> neighbors = new ArrayList<>();
        for (var b : bucket) {
          if (!a.id().equals(b.id())
              && a.expense() != b.expense()
              && !a.account().equals(b.account())
              && compatible(a, b)
              && Math.abs(ChronoUnit.DAYS.between(a.postedDate(), b.postedDate())) <= 3) {
            neighbors.add(b);
          }
        }
        possible.put(a.id(), neighbors);
      }
      for (var a : bucket) {
        var neighbors = possible.get(a.id());
        if (neighbors.size() == 1 && possible.get(neighbors.get(0).id()).size() == 1) {
          matched.add(a.id());
          matched.add(neighbors.get(0).id());
        }
      }
    }
    return matched;
  }

  private static boolean compatible(Leg a, Leg b) {
    if (a.repayment() == b.repayment()) return true;
    Leg generic = a.repayment() ? b : a;
    AccountKind expected = generic.expense() ? AccountKind.DEPOSITORY : AccountKind.CREDIT_CARD;
    return generic.accountKind() == null || expected.name().equals(generic.accountKind());
  }
}
