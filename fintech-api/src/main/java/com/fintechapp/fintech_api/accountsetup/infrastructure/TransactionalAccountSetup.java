package com.fintechapp.fintech_api.accountsetup.infrastructure;

import com.fintechapp.fintech_api.accountsetup.application.CompleteAccountSetup;
import com.fintechapp.fintech_api.accountsetup.application.SetupProfile;
import java.math.BigDecimal;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class TransactionalAccountSetup {
  private final CompleteAccountSetup operation;

  public TransactionalAccountSetup(CompleteAccountSetup operation) {
    this.operation = operation;
  }

  @Transactional
  public SetupProfile execute(String ownerId, BigDecimal income, String currency) {
    return operation.execute(ownerId, income, currency);
  }
}
