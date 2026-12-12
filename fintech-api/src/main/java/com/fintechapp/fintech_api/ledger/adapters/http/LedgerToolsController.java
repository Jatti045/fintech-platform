package com.fintechapp.fintech_api.ledger.adapters.http;

import com.fintechapp.fintech_api.dto.auth.AuthenticatedUser;
import com.fintechapp.fintech_api.ledger.adapters.query.LedgerTools;
import com.fintechapp.fintech_api.ledger.application.ApplyImportReview;
import com.fintechapp.fintech_api.ledger.infrastructure.LedgerImportReview;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/transactions")
public class LedgerToolsController {
  private final LedgerTools tools;
  private final LedgerImportReview importReview;

  public LedgerToolsController(LedgerTools tools, LedgerImportReview importReview) {
    this.tools = tools;
    this.importReview = importReview;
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
      @RequestBody ApplyImportReview.Review review) {
    try {
      importReview.apply(actor, review);
    } catch (ApplyImportReview.OwnerUnavailable unavailable) {
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
    } catch (ApplyImportReview.InvalidSelection invalid) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid ledger selection");
    } catch (ApplyImportReview.StaleSelection stale) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Refresh the review before applying");
    }
    return ResponseEntity.noContent().build();
  }
}
