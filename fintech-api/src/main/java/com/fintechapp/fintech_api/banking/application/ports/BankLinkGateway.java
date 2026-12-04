package com.fintechapp.fintech_api.banking.application.ports;

import com.fintechapp.fintech_api.banking.domain.BankCredential;
import com.fintechapp.fintech_api.banking.domain.BankLinkSession;
import com.fintechapp.fintech_api.banking.domain.BankReference;

public interface BankLinkGateway {
  BankLinkSession startLink(String ownerId);

  BankLinkSession startRepair(String ownerId, BankCredential credential);

  Exchange exchange(String singleUseToken);

  record Exchange(BankReference connection, BankCredential credential, String supportReference) {}
}
