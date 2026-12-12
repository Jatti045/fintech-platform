package com.fintechapp.fintech_api.ledger.adapters.query;

import com.fintechapp.fintech_api.dto.auth.AuthenticatedUser;
import com.fintechapp.fintech_api.dto.transaction.UpdateTransactionRequest;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.HashSet;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Coordinates bounded owner reads and applies the existing single-row write in one transaction. */
public class LedgerTools {
  public interface Editor {
    void update(AuthenticatedUser actor, String id, UpdateTransactionRequest request);
  }

  public record Candidate(String id, String revision, String name, Instant date, double amount,
      String currency, String category, String budgetId, String budget) {}
  public record Selection(String id, String revision) {}
  public record Review(LocalDate month, String budgetId, String category, List<Selection> rows) {}

  private final JdbcTemplate jdbc;
  private final Editor editor;

  public LedgerTools(JdbcTemplate jdbc, Editor editor) {
    this.jdbc = jdbc;
    this.editor = editor;
  }

  private static Timestamp start(LocalDate day) {
    if (day == null || day.getYear() < 1 || day.getYear() > 9999) throw invalid();
    return Timestamp.from(day.atStartOfDay(ZoneOffset.UTC).toInstant());
  }

  private static String owner(AuthenticatedUser actor) {
    if (actor == null || actor.userId() == null || actor.userId().isBlank())
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
    return actor.userId();
  }

  private static ResponseStatusException invalid() {
    return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid ledger selection");
  }

  private static ResponseStatusException changed() {
    return new ResponseStatusException(HttpStatus.CONFLICT, "Refresh the review before applying");
  }

  public List<Candidate> candidates(AuthenticatedUser actor, LocalDate month) {
    if (month == null || month.getDayOfMonth() != 1) throw invalid();
    return jdbc.query("""
        SELECT t.id,t.xmin::text AS revision,t.name,t.transaction_date,t.amount,t.base_currency,
               t.category,t.budget_id,b.category AS budget
        FROM transactions t LEFT JOIN budgets b ON t.budget_id=b.id AND t.user_id=b.user_id
        WHERE t.user_id=? AND t.transaction_date>=? AND t.transaction_date<?
          AND t.plaid_transaction_id IS NOT NULL AND t.plaid_pending IS FALSE
          AND NOT t.is_transfer AND NOT t.credit_card_payment AND t.type='EXPENSE'
          AND t.amount<>0 AND lower(trim(t.category)) IN ('uncategorized','other')
          AND t.applied_rule_id IS NULL AND NOT t.legacy_classification
          AND t.category_override IS NULL AND t.budget_override_id IS NULL
          AND t.budget_override_category IS NULL AND t.name_override IS NULL
          AND (t.budget_id IS NULL OR b.id IS NOT NULL)
        ORDER BY t.transaction_date DESC,t.id DESC LIMIT 100
        """, (rs, index) -> new Candidate(rs.getString("id"), rs.getString("revision"),
            rs.getString("name"), rs.getTimestamp("transaction_date").toInstant(),
            rs.getDouble("amount"), rs.getString("base_currency"), rs.getString("category"),
            rs.getString("budget_id"), rs.getString("budget")),
        owner(actor), start(month), start(month.plusMonths(1)));
  }

  @Transactional
  public void apply(AuthenticatedUser actor, Review request) {
    String user = owner(actor);
    if (request == null || request.rows() == null || request.rows().isEmpty()
        || request.rows().size() > 25 || request.month() == null || request.budgetId() == null
        || request.category() == null || request.category().isBlank()) throw invalid();
    if (jdbc.queryForList("SELECT id FROM users WHERE id=? FOR UPDATE", String.class, user).isEmpty())
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
    var month = request.month();
    if (jdbc.queryForList("""
        SELECT id FROM budgets WHERE user_id=? AND id=? AND category=? AND date>=? AND date<?
        FOR UPDATE
        """, String.class, user, request.budgetId(), request.category(), start(month),
        start(month.plusMonths(1))).isEmpty()) throw changed();
    var eligible = candidates(actor, month);
    var ids = new HashSet<String>();
    for (var row : request.rows()) {
      if (row == null || !ids.add(row.id())) throw invalid();
      if (eligible.stream().noneMatch(c -> c.id().equals(row.id())
          && c.revision().equals(row.revision()))) throw changed();
    }
    var edit = new UpdateTransactionRequest(null, null, request.category(), null, null, null,
        request.budgetId(), null, null, null);
    for (var row : request.rows()) editor.update(actor, row.id(), edit);
  }

  public String export(AuthenticatedUser actor, LocalDate from, LocalDate through) {
    if (from == null || through == null || through.isBefore(from)
        || ChronoUnit.DAYS.between(from, through) >= 366) throw invalid();
    var rows = jdbc.query("""
        SELECT id,transaction_date,name,category,type,amount,base_currency,original_amount,
               original_currency,is_transfer,credit_card_payment
        FROM transactions WHERE user_id=? AND transaction_date>=? AND transaction_date<?
        ORDER BY transaction_date,id LIMIT 5001
        """, (rs, index) -> {
          double amount = rs.getDouble("amount");
          String type = rs.getString("type");
          return String.join(",", text(rs.getString("id")), rs.getTimestamp("transaction_date").toInstant().toString(),
              text(rs.getString("name")), text(rs.getString("category")), text(type),
              Double.toString(amount), text(rs.getString("base_currency")),
              rs.getObject("original_amount") == null ? "" : Double.toString(rs.getDouble("original_amount")),
              text(rs.getString("original_currency")), Boolean.toString(rs.getBoolean("is_transfer")),
              Boolean.toString(rs.getBoolean("credit_card_payment")),
              Boolean.toString("EXPENSE".equals(type) && amount < 0 && !rs.getBoolean("is_transfer")));
        }, owner(actor), start(from), start(through.plusDays(1)));
    if (rows.size() > 5000) throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE);
    return "id,date_utc,name,category,type,amount,base_currency,original_amount,original_currency,"
        + "transfer,credit_card_payment,expense_credit\r\n"
        + String.join("\r\n", rows) + (rows.isEmpty() ? "" : "\r\n");
  }

  static String text(String value) {
    if (value == null) return "";
    String probe = value.replaceFirst("^[\\p{Z}\\p{C}]+", "");
    if (!probe.isEmpty() && "=+-@＝＋－＠".indexOf(probe.charAt(0)) >= 0) value = "'" + value;
    return "\"" + value.replace("\"", "\"\"") + "\"";
  }
}
