package com.fintechapp.fintech_api.banking.infrastructure.sync;

import com.fintechapp.fintech_api.banking.application.ports.ProviderFailure;
import com.fintechapp.fintech_api.banking.application.ports.SyncFailurePolicy;
import com.fintechapp.fintech_api.service.PlaidPaginationMutationException;
import com.fintechapp.fintech_api.service.PlaidSyncDeferredException;
import java.util.List;
import java.util.Locale;
import org.springframework.dao.TransientDataAccessException;
import org.springframework.http.HttpStatusCode;
import org.springframework.web.server.ResponseStatusException;

public final class SpringSyncFailurePolicy implements SyncFailurePolicy {
  @Override
  public Failure classify(RuntimeException exception) {
    var disposition =
        isActionRequired(exception)
            ? Disposition.ACTION_REQUIRED
            : (isRetryable(exception) ? Disposition.RETRY : Disposition.FAIL);
    return new Failure(disposition, errorCode(exception));
  }

  private static boolean isActionRequired(Throwable failure) {
    for (Throwable current = failure; current != null; current = current.getCause()) {
      if (current instanceof ProviderFailure provider) {
        return provider.kind() == ProviderFailure.Kind.REAUTHORIZATION_REQUIRED
            || provider.kind() == ProviderFailure.Kind.INVALID_CREDENTIAL;
      }
    }
    String code = errorCode(failure);
    return "ITEM_LOGIN_REQUIRED".equals(code) || "INVALID_ACCESS_TOKEN".equals(code);
  }

  private static boolean isRetryable(Throwable failure) {
    if (failure instanceof PlaidSyncDeferredException
        || failure instanceof PlaidPaginationMutationException
        || failure instanceof TransientDataAccessException
        || failure instanceof java.sql.SQLTransientException) {
      return true;
    }
    for (Throwable current = failure; current != null; current = current.getCause()) {
      if (current instanceof ProviderFailure provider) {
        return provider.kind() == ProviderFailure.Kind.RETRYABLE
            || provider.kind() == ProviderFailure.Kind.RESTART_SEQUENCE;
      }
    }
    for (Throwable current = failure; current != null; current = current.getCause()) {
      if (current.getMessage() != null && current.getMessage().contains("Plaid error ")) {
        return isTransientProviderCode(errorCode(current));
      }
      if (current instanceof ResponseStatusException response) {
        HttpStatusCode status = response.getStatusCode();
        return status.value() == 429 || status.is5xxServerError();
      }
    }
    return failure instanceof java.io.IOException
        || failure instanceof java.util.concurrent.TimeoutException;
  }

  private static boolean isTransientProviderCode(String code) {
    return code != null
        && List.of(
                "INTERNAL_SERVER_ERROR",
                "RATE_LIMIT_EXCEEDED",
                "INSTITUTION_DOWN",
                "INSTITUTION_NOT_RESPONDING",
                "PLANNED_MAINTENANCE",
                "PRODUCT_NOT_READY",
                "ITEM_RATE_LIMIT_EXCEEDED")
            .contains(code);
  }

  private static String errorCode(Throwable failure) {
    for (Throwable current = failure; current != null; current = current.getCause()) {
      if (current instanceof PlaidSyncDeferredException deferred) return deferred.code();
    }
    for (Throwable current = failure; current != null; current = current.getCause()) {
      if (current instanceof ProviderFailure provider) return provider.diagnosticCode();
    }
    String text = failureText(failure);
    int marker = text.indexOf("Plaid error ");
    if (marker >= 0) {
      String value = text.substring(marker + 12).split(":", 2)[0];
      return value.replaceAll("[^A-Za-z0-9_-]", "_");
    }
    return failure
        .getClass()
        .getSimpleName()
        .toUpperCase(Locale.ROOT)
        .replaceAll("[^A-Z0-9_]", "_");
  }

  private static String failureText(Throwable failure) {
    StringBuilder text = new StringBuilder();
    for (Throwable current = failure; current != null; current = current.getCause()) {
      if (current.getMessage() != null) text.append(current.getMessage()).append(' ');
    }
    return text.toString();
  }
}
