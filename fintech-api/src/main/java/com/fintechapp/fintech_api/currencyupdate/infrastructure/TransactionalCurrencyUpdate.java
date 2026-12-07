package com.fintechapp.fintech_api.currencyupdate.infrastructure;

import com.fintechapp.fintech_api.currencyupdate.application.ChangeAccountCurrency;
import com.fintechapp.fintech_api.currencyupdate.application.CurrencyProfile;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class TransactionalCurrencyUpdate {
  private final ChangeAccountCurrency operation;

  public TransactionalCurrencyUpdate(ChangeAccountCurrency operation) {
    this.operation = operation;
  }

  @Transactional
  public CurrencyProfile execute(String ownerId, String requestedCurrency) {
    return operation.execute(ownerId, requestedCurrency);
  }
}
