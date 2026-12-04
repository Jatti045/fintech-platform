package com.fintechapp.fintech_api.service;

import static com.fintechapp.fintech_api.banking.adapters.plaid.PlaidTaxonomy.CREDIT_CARD_PAYMENT;
import static org.junit.jupiter.api.Assertions.*;

import com.fintechapp.fintech_api.banking.adapters.plaid.PlaidTaxonomy;
import com.fintechapp.fintech_api.banking.domain.ImportedLedgerTreatment;
import com.fintechapp.fintech_api.banking.domain.ImportedTransaction.AccountKind;
import com.fintechapp.fintech_api.banking.infrastructure.ledger.PlaidTransactionIngestService.PlaidTransaction;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class PlaidTransferDetectorTest {
  private boolean classify(
      double amount,
      String primary,
      String detailed,
      String confidence,
      String code,
      AccountKind account) {
    var tx =
        new PlaidTransaction(
            "payment",
            "Uninformative bank description",
            Instant.EPOCH,
            primary,
            amount,
            false,
            "CAD",
            null,
            "account",
            "item",
            detailed,
            false,
            null,
            null,
            code,
            primary,
            confidence,
            account);
    return ImportedLedgerTreatment.classify(tx.amount(), tx.evidence(), account, false, false)
        .repayment();
  }

  @Test
  void explicitPaymentDoesNotRequireMatchingAnotherLeg() {
    assertTrue(
        classify(
            20,
            "LOAN_PAYMENTS",
            CREDIT_CARD_PAYMENT,
            "HIGH",
            "bill payment",
            AccountKind.DEPOSITORY));
    assertTrue(
        classify(
            -20,
            "LOAN_PAYMENTS",
            CREDIT_CARD_PAYMENT,
            "VERY_HIGH",
            "transfer",
            AccountKind.CREDIT_CARD));
    assertTrue(classify(-20, null, CREDIT_CARD_PAYMENT, null, null, null));
    assertFalse(classify(0, null, CREDIT_CARD_PAYMENT, null, null, null));
  }

  @Test
  void specificAccountTransferCreditOnACardReducesTheBalance() {
    assertTrue(
        classify(
            -20,
            "TRANSFER_IN",
            "TRANSFER_IN_ACCOUNT_TRANSFER",
            "HIGH",
            "transfer",
            AccountKind.CREDIT_CARD));
    assertFalse(
        classify(
            -20,
            "TRANSFER_IN",
            "TRANSFER_IN_ACCOUNT_TRANSFER",
            "HIGH",
            "transfer",
            AccountKind.DEPOSITORY));
    assertFalse(classify(-20, "TRANSFER_IN", null, "HIGH", "transfer", AccountKind.CREDIT_CARD));
  }

  @ParameterizedTest
  @ValueSource(strings = {"MEDIUM", "LOW", "UNKNOWN", "UNRECOGNIZED"})
  void uncertainPaymentCategoryRetainsNormalAccounting(String confidence) {
    assertFalse(
        classify(
            20,
            "LOAN_PAYMENTS",
            CREDIT_CARD_PAYMENT,
            confidence,
            "payment",
            AccountKind.DEPOSITORY));
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "purchase",
        "refund",
        "interest",
        "bank charge",
        "late fee",
        "membership fee",
        "cash advance"
      })
  void contradictoryInstitutionCodeTakesPrecedenceOverPaymentCategory(String code) {
    assertFalse(
        classify(
            20, "LOAN_PAYMENTS", CREDIT_CARD_PAYMENT, "VERY_HIGH", code, AccountKind.CREDIT_CARD));
  }

  @ParameterizedTest
  @NullSource
  @ValueSource(
      strings = {
        "TRANSFER_IN",
        "TRANSFER_OUT",
        "TRANSFER_IN_ACCOUNT_TRANSFER",
        "TRANSFER_OUT_ACCOUNT_TRANSFER",
        "TRANSFER_OUT_THIRD_PARTY_P2P",
        "LOAN_PAYMENTS_OTHER_PAYMENT",
        "LOAN_PAYMENTS_INTEREST_PAYMENT",
        "BANK_FEES_INTEREST_CHARGE",
        "INCOME_WAGES"
      })
  void onlyExactCardPaymentCategoryQualifies(String detailed) {
    assertFalse(classify(20, null, detailed, "VERY_HIGH", "payment", AccountKind.DEPOSITORY));
  }

  @Test
  void contradictoryPrimaryOrAccountKeepsNormalAccounting() {
    assertFalse(
        classify(-20, "INCOME", CREDIT_CARD_PAYMENT, "HIGH", null, AccountKind.CREDIT_CARD));
    assertFalse(classify(-20, null, CREDIT_CARD_PAYMENT, "HIGH", null, AccountKind.DEPOSITORY));
    assertFalse(classify(20, null, CREDIT_CARD_PAYMENT, "HIGH", null, AccountKind.OTHER));
    assertEquals(AccountKind.DEPOSITORY, PlaidTaxonomy.accountKind("depository", "checking"));
    assertEquals(AccountKind.CREDIT_CARD, PlaidTaxonomy.accountKind("credit", "credit card"));
    assertEquals(AccountKind.OTHER, PlaidTaxonomy.accountKind("loan", "line of credit"));
    assertNull(PlaidTaxonomy.accountKind("credit", null));
  }
}
