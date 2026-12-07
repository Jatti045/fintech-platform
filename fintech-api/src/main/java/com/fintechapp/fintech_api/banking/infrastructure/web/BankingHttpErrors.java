package com.fintechapp.fintech_api.banking.infrastructure.web;

import com.fintechapp.fintech_api.banking.application.api.BankingFailure;
import com.fintechapp.fintech_api.banking.application.ports.ProviderFailure;
import java.util.function.Supplier;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public final class BankingHttpErrors {
  private BankingHttpErrors() {}

  public static <T> T translate(Supplier<T> operation) {
    try {
      return operation.get();
    } catch (BankingFailure failure) {
      HttpStatus status =
          switch (failure.kind()) {
            case UNAUTHENTICATED -> HttpStatus.UNAUTHORIZED;
            case LINK_RESTRICTED -> HttpStatus.FORBIDDEN;
            case INVALID_INPUT -> HttpStatus.BAD_REQUEST;
            case NOT_FOUND -> HttpStatus.NOT_FOUND;
            case CONFLICT -> HttpStatus.CONFLICT;
            case REMOVED -> HttpStatus.GONE;
            case UNCONFIRMED -> HttpStatus.SERVICE_UNAVAILABLE;
          };
      throw new ResponseStatusException(status, failure.getMessage());
    } catch (ProviderFailure failure) {
      throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Bank provider request failed.");
    }
  }
}
