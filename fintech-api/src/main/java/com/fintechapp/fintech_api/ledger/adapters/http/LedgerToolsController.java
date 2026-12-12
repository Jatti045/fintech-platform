package com.fintechapp.fintech_api.ledger.adapters.http;

import com.fintechapp.fintech_api.dto.auth.AuthenticatedUser;
import com.fintechapp.fintech_api.ledger.adapters.query.LedgerTools;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/transactions")
public class LedgerToolsController {
  private final LedgerTools tools;

  public LedgerToolsController(LedgerTools tools) {
    this.tools = tools;
  }

  @GetMapping(value = "/export", produces = "text/csv;charset=UTF-8")
  public ResponseEntity<String> export(@AuthenticationPrincipal AuthenticatedUser actor,
      @RequestParam LocalDate from, @RequestParam LocalDate through) {
    return ResponseEntity.ok().cacheControl(CacheControl.noStore())
        .header("Content-Disposition", "attachment; filename=\"transactions.csv\"")
        .body(tools.export(actor, from, through));
  }

  @GetMapping("/review")
  public ResponseEntity<List<LedgerTools.Candidate>> review(@AuthenticationPrincipal AuthenticatedUser actor,
      @RequestParam LocalDate month) {
    return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(tools.candidates(actor, month));
  }

  @PostMapping("/review")
  public ResponseEntity<Void> apply(@AuthenticationPrincipal AuthenticatedUser actor,
      @RequestBody LedgerTools.Review review) {
    tools.apply(actor, review);
    return ResponseEntity.noContent().build();
  }
}
