package com.fintechapp.fintech_api.banking.adapters.plaid;

import com.fintechapp.fintech_api.banking.application.ports.BankRevocationGateway;
import com.fintechapp.fintech_api.banking.domain.BankCredential;
import java.util.Map;
import java.util.Set;
import org.springframework.http.MediaType;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Remote cleanup only. Never expose tokens or provider error messages in logs/exceptions. */
public final class PlaidRevocationAdapter implements BankRevocationGateway {
  private static final ObjectMapper MAPPER = new ObjectMapper();
  private static final Set<String> SAFE_CODES =
      Set.of(
          "INVALID_API_KEYS",
          "INVALID_CLIENT_ID",
          "INVALID_ACCESS_TOKEN",
          "UNAUTHORIZED_ENVIRONMENT",
          "UNAUTHORIZED_ROUTE_ACCESS",
          "ITEM_LOGIN_REQUIRED",
          "RATE_LIMIT_EXCEEDED",
          "INTERNAL_SERVER_ERROR",
          "INSTITUTION_DOWN");
  private final RestClient client;
  private final PlaidBankGateway.Settings settings;

  public PlaidRevocationAdapter(RestClient client, PlaidBankGateway.Settings settings) {
    this.client = client;
    this.settings = settings;
  }

  @Override
  public void revoke(BankCredential credential) {
    String token = credential.value();
    try {
      JsonNode response =
          client
              .post()
              .uri("/item/remove")
              .contentType(MediaType.APPLICATION_JSON)
              .body(
                  Map.of(
                      "client_id",
                      settings.clientId(),
                      "secret",
                      settings.secret(),
                      "access_token",
                      token))
              .retrieve()
              .body(JsonNode.class);
      if (response == null
          || !StringUtils.hasText(response.path("request_id").asString(null))
          || response.has("error_code")) {
        throw new Failure("INVALID_PROVIDER_RESPONSE");
      }
    } catch (RestClientResponseException ex) {
      String code = "HTTP_" + ex.getStatusCode().value();
      try {
        JsonNode error = MAPPER.readTree(ex.getResponseBodyAsString());
        String providerCode = error.path("error_code").asString("");
        // Plaid documents this as a removed/depermissioned or nonexistent Item.
        // INVALID_ACCESS_TOKEN is ambiguous (e.g. wrong environment), so keep retrying it.
        if (ex.getStatusCode().value() == 400
            && "ITEM_NOT_FOUND".equals(providerCode)
            && "ITEM_ERROR".equals(error.path("error_type").asString(""))) return;
        if (SAFE_CODES.contains(providerCode)) code = providerCode;
      } catch (RuntimeException ignored) {
        // Malformed error bodies are failures, never evidence of revocation.
      }
      throw new Failure(code);
    } catch (RestClientException ex) {
      throw new Failure("PROVIDER_UNAVAILABLE");
    }
  }
}
