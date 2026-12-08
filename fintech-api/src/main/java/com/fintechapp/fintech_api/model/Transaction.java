package com.fintechapp.fintech_api.model;

import com.fintechapp.fintech_api.ledger.domain.TransactionAmount;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.annotations.UuidGenerator;

@Entity
@Table(
    name = "transactions",
    indexes = {
      @Index(name = "idx_transactions_user_date", columnList = "user_id,transaction_date"),
      @Index(name = "idx_transactions_budget", columnList = "budget_id"),
      @Index(name = "idx_transactions_type", columnList = "type"),
      @Index(name = "uq_transactions_plaid_id", columnList = "plaid_transaction_id", unique = true)
    })
@Getter
@Setter
@NoArgsConstructor
public class Transaction {

  @Id
  @GeneratedValue
  @UuidGenerator
  @Column(nullable = false, updatable = false, length = 36)
  private String id;

  @Column(nullable = false)
  private String name;

  @Column(name = "transaction_date", nullable = false)
  private Instant date;

  @Column(nullable = false)
  private String category;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false)
  private TransactionType type;

  /** Signed net expense: negative EXPENSE amounts reverse spending and never count as income. */
  @Column(nullable = false)
  private double amount;

  public boolean isExpenseCredit() {
    return new TransactionAmount(amount, type == TransactionType.EXPENSE).isExpenseCredit();
  }

  @Column(name = "base_currency")
  private String baseCurrency;

  @Column(name = "original_amount")
  private Double originalAmount;

  @Column(name = "original_currency")
  private String originalCurrency;

  @Column(name = "plaid_transaction_id", length = 128)
  private String plaidTransactionId;

  /**
   * Plaid's structured {@code account_id} for the account this transaction belongs to. Persisted so
   * the application can later establish which accounts belong to the same user at the same
   * institution.
   */
  @Column(name = "plaid_account_id", length = 128)
  private String plaidAccountId;

  /**
   * The Plaid item (financial institution connection) this transaction was synchronized from.
   * Persisted so account ownership can be proven against the user's own Plaid items.
   */
  @Column(name = "plaid_item_id", length = 128)
  private String plaidItemId;

  /**
   * Plaid's {@code personal_finance_category.detailed} code (falling back to {@code subcategory}).
   * Persisted because {@code category} keeps only the coarse {@code primary} code (e.g. {@code
   * TRANSFER_OUT}), which is shared by genuine internal transfers and P2P apps (Cash App/Venmo).
   * Only the detailed code distinguishes {@code TRANSFER_OUT_ACCOUNT_TRANSFER} from {@code
   * TRANSFER_OUT_THIRD_PARTY_P2P}.
   */
  @Column(name = "plaid_pfc_detailed", length = 128)
  private String plaidPfcDetailed;

  private String plaidAccountKind;

  private boolean creditCardPayment;

  public String getPlaidAccountKind() {
    return plaidAccountKind;
  }

  public void setPlaidAccountKind(String plaidAccountKind) {
    this.plaidAccountKind = plaidAccountKind;
  }

  public boolean isCreditCardPayment() {
    return creditCardPayment;
  }

  public void setCreditCardPayment(boolean creditCardPayment) {
    this.creditCardPayment = creditCardPayment;
  }

  @Column(name = "plaid_posted_date")
  private java.time.LocalDate plaidPostedDate;

  // Nullable for rows imported before pending metadata was retained.
  @Column(name = "plaid_pending")
  private Boolean plaidPending;

  @Column(name = "plaid_pending_transaction_id", length = 128)
  private String plaidPendingTransactionId;

  /**
   * True for account movements excluded from income and spending, including paired internal
   * transfers and explicit credit card repayments.
   */
  @Column(
      name = "is_transfer",
      nullable = false,
      columnDefinition = "boolean not null default false")
  private boolean transfer;

  @Column(columnDefinition = "TEXT")
  private String description;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "user_id", nullable = false)
  private User user;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "budget_id")
  private Budget budget;

  @Column(name = "legacy_name")
  private String legacyName;

  @Column(name = "legacy_category")
  private String legacyCategory;

  @Column(name = "legacy_budget_category")
  private String legacyBudgetCategory;

  @org.hibernate.annotations.ColumnDefault("false")
  @Column(name = "rules_disabled", nullable = false)
  private boolean rulesDisabled;

  @Column(name = "provider_name")
  private String providerName;

  @Column(name = "provider_category")
  private String providerCategory;

  @Column(name = "name_override")
  private String nameOverride;

  @Column(name = "category_override")
  private String categoryOverride;

  @Column(name = "budget_override_id")
  private String budgetOverrideId;

  @Column(name = "budget_override_category")
  private String budgetOverrideCategory;

  @org.hibernate.annotations.ColumnDefault("false")
  @Column(name = "legacy_classification", nullable = false)
  private boolean legacyClassification;

  @Column(name = "applied_rule_id")
  private String appliedRuleId;

  @Column(name = "applied_rule_version")
  private Long appliedRuleVersion;

  @Column(name = "rule_title")
  private String ruleTitle;

  @Column(name = "rule_display_name")
  private String ruleDisplayName;

  @Column(name = "rule_category")
  private String ruleCategory;

  @Column(name = "rule_budget_category")
  private String ruleBudgetCategory;

  @CreationTimestamp
  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @UpdateTimestamp
  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;
}
