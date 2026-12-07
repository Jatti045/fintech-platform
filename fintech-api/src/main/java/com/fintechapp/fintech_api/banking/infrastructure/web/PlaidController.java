package com.fintechapp.fintech_api.banking.infrastructure.web;

import static com.fintechapp.fintech_api.banking.infrastructure.web.BankingHttpErrors.translate;

import com.fintechapp.fintech_api.banking.application.api.BankConnections;
import com.fintechapp.fintech_api.dto.auth.AuthenticatedUser;
import com.fintechapp.fintech_api.dto.plaid.DisconnectItemResponse;
import com.fintechapp.fintech_api.dto.plaid.ExchangePublicTokenRequest;
import com.fintechapp.fintech_api.dto.plaid.ExchangeTokenResponse;
import com.fintechapp.fintech_api.dto.plaid.LinkTokenResponse;
import com.fintechapp.fintech_api.dto.plaid.ManualSyncResponse;
import com.fintechapp.fintech_api.dto.plaid.PlaidItemResponse;
import com.fintechapp.fintech_api.dto.plaid.PlaidItemsResponse;
import com.fintechapp.fintech_api.dto.plaid.ReauthCompleteRequest;
import com.fintechapp.fintech_api.dto.plaid.ReauthCompleteResponse;
import com.fintechapp.fintech_api.dto.plaid.UpdateLinkTokenRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.core.JacksonException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

/**
 * Plaid integration endpoints. Link-token creation and token exchange are authenticated; the
 * webhook endpoint is public (see {@code SecurityConfig}) and acknowledges sync events only after
 * their PostgreSQL job has committed.
 */
@RestController
@RequestMapping("/api/plaid")
public class PlaidController {

  private static final Logger logger = LoggerFactory.getLogger(PlaidController.class);
  private static final String PLAID_VERIFICATION_HEADER = "Plaid-Verification";

  private final BankConnections connections;
  private final PlaidWebhookEventAdapter webhookService;
  private final PlaidWebhookVerificationService webhookVerificationService;
  private final ObjectMapper objectMapper;

  public PlaidController(
      BankConnections connections,
      PlaidWebhookEventAdapter webhookService,
      PlaidWebhookVerificationService webhookVerificationService,
      ObjectMapper objectMapper) {
    this.connections = connections;
    this.webhookService = webhookService;
    this.webhookVerificationService = webhookVerificationService;
    this.objectMapper = objectMapper;
  }

  public record ConnectionCapability(boolean canConnectBank) {}

  @GetMapping("/capabilities")
  public ConnectionCapability getCapabilities(
      @AuthenticationPrincipal AuthenticatedUser authenticatedUser) {
    return new ConnectionCapability(
        translate(() -> connections.canConnect(owner(authenticatedUser))));
  }

  /** Generates a Plaid Link token for the authenticated user. */
  @PostMapping("/link-token")
  public LinkTokenResponse createLinkToken(
      @AuthenticationPrincipal AuthenticatedUser authenticatedUser) {
    String linkToken = translate(() -> connections.startLink(owner(authenticatedUser))).token();
    return new LinkTokenResponse(true, "Link token created", new LinkTokenResponse.Data(linkToken));
  }

  /** Exchanges the frontend-returned public token for a persisted Plaid item. */
  @PostMapping("/token")
  public ExchangeTokenResponse exchangePublicToken(
      @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
      @Valid @RequestBody ExchangePublicTokenRequest request) {
    var connection =
        translate(() -> connections.connect(owner(authenticatedUser), request.publicToken()));
    var response = response(connection);
    return new ExchangeTokenResponse(
        true, "Bank connected", new ExchangeTokenResponse.Data(response));
  }

  /** Lists the active bank connections for the authenticated user. */
  @GetMapping("/items")
  public PlaidItemsResponse listItems(
      @AuthenticationPrincipal AuthenticatedUser authenticatedUser) {
    List<PlaidItemResponse> items =
        translate(() -> connections.list(owner(authenticatedUser))).stream()
            .map(PlaidController::response)
            .toList();
    return new PlaidItemsResponse(
        true, "Bank connections loaded", new PlaidItemsResponse.Data(items));
  }

  /** Revokes a Plaid item at Plaid and removes it from the user's profile. */
  @DeleteMapping("/items/{itemId}")
  public DisconnectItemResponse disconnectItem(
      @AuthenticationPrincipal AuthenticatedUser authenticatedUser, @PathVariable String itemId) {
    String deletedItemId =
        translate(() -> connections.disconnect(owner(authenticatedUser), itemId));
    return new DisconnectItemResponse(
        true,
        "Bank disconnected locally. Remote revocation is pending.",
        new DisconnectItemResponse.Data(deletedItemId));
  }

  /**
   * Creates an update-mode Plaid Link token so the user can repair a connection that needs
   * re-authentication. Re-uses the existing access_token and does NOT exchange a new public token
   * after completion.
   */
  @PostMapping("/link-token/update")
  public LinkTokenResponse createUpdateLinkToken(
      @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
      @Valid @RequestBody UpdateLinkTokenRequest request) {
    String linkToken =
        translate(() -> connections.startRepair(owner(authenticatedUser), request.itemId()))
            .token();
    return new LinkTokenResponse(
        true, "Update link token created", new LinkTokenResponse.Data(linkToken));
  }

  /**
   * Marks the item {@code ACTIVE} again after the user completes update mode and kicks off a
   * transaction sync so the repaired connection's data is refreshed immediately.
   */
  @PostMapping("/items/reauth-complete")
  public ReauthCompleteResponse completeReauth(
      @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
      @Valid @RequestBody ReauthCompleteRequest request) {
    var item =
        translate(() -> connections.completeRepair(owner(authenticatedUser), request.itemId()));
    return new ReauthCompleteResponse(
        true,
        "Bank connection repaired",
        new ReauthCompleteResponse.Data(
            item.reference().value(), item.status(), clientSyncStatus(item.sync().status())));
  }

  /**
   * Manually queues a transaction sync for the given item. A 202 response means the request was
   * durably recorded, not that synchronization ended.
   */
  @PostMapping("/sync/{itemId}")
  public ResponseEntity<ManualSyncResponse> manualSync(
      @AuthenticationPrincipal AuthenticatedUser authenticatedUser, @PathVariable String itemId) {
    var request = translate(() -> connections.requestSync(owner(authenticatedUser), itemId));
    var jobStatus = request.sync();
    return ResponseEntity.accepted()
        .body(
            new ManualSyncResponse(
                true,
                "Transaction sync queued",
                new ManualSyncResponse.Data(
                    request.reference().value(),
                    clientSyncStatus(jobStatus.status()),
                    jobStatus.nextAttemptAt())));
  }

  /**
   * Public Plaid webhook endpoint. Sync requests are durably recorded before successful
   * acknowledgment; a queue persistence failure returns 5xx.
   *
   * <p>Every incoming request must provide a valid {@code Plaid-Verification} JWT signed by Plaid.
   * The signature, age (within 5 minutes), and body hash are cryptographically verified before the
   * payload is parsed or trusted. Requests without a valid verification header are rejected
   * immediately with 401 Unauthorized.
   */
  @PostMapping({"/webhook", "/webhook/"})
  public ResponseEntity<Map<String, Object>> handleWebhook(
      @RequestBody String rawBody,
      @RequestHeader(value = PLAID_VERIFICATION_HEADER, required = false)
          String verificationHeader) {
    if (!StringUtils.hasText(verificationHeader)) {
      logger.warn("Plaid webhook rejected: missing {} header", PLAID_VERIFICATION_HEADER);
      throw new ResponseStatusException(
          HttpStatus.UNAUTHORIZED, "Plaid webhook verification header missing");
    }
    if (!webhookVerificationService.verify(verificationHeader, rawBody)) {
      logger.warn("Plaid webhook rejected: signature verification failed");
      throw new ResponseStatusException(
          HttpStatus.UNAUTHORIZED, "Plaid webhook verification failed");
    }

    Map<String, Object> payload;
    try {
      payload = objectMapper.readValue(rawBody, new TypeReference<Map<String, Object>>() {});
    } catch (JacksonException ex) {
      // Malformed payload — dead-letter and ack 200 so Plaid does not retry.
      logger.warn("Received malformed verified Plaid webhook payload ({})", ex.getClass().getSimpleName());
      webhookService.deadLetterWebhook(rawBody, ex);
      return ResponseEntity.ok(Map.of("success", true));
    }

    try {
      webhookService.handleWebhook(payload);
    } catch (ResponseStatusException ex) {
      if (ex.getStatusCode().is4xxClientError()) {
        logger.warn(
            "Rejected verified Plaid webhook payload with status={}", ex.getStatusCode().value());
        webhookService.deadLetterWebhook(rawBody, ex);
        return ResponseEntity.ok(Map.of("success", true));
      }
      throw ex;
    } catch (RuntimeException ex) {
      // In particular, do not acknowledge a sync event when PostgreSQL
      // could not durably record its job; Plaid can redeliver it.
      logger.error(
          "Verified Plaid webhook could not be durably processed ({})",
          ex.getClass().getSimpleName());
      throw ex;
    }
    return ResponseEntity.ok(Map.of("success", true));
  }

  private static String owner(AuthenticatedUser user) {
    return user == null ? null : user.userId();
  }

  private static PlaidItemResponse response(BankConnections.Connection item) {
    var sync = item.sync();
    return new PlaidItemResponse(
        item.id(),
        item.reference().value(),
        item.institutionName(),
        item.createdAt(),
        item.status(),
        item.syncError(),
        item.lastSyncedAt(),
        item.reauthRequestedAt(),
        clientSyncStatus(sync.status()),
        sync.attemptCount(),
        sync.nextAttemptAt());
  }

  private static String clientSyncStatus(String status) {
    return "PROCESSING".equals(status) ? "SYNCING" : status;
  }
}
