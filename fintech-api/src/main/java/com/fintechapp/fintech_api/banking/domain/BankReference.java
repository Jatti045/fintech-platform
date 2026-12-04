package com.fintechapp.fintech_api.banking.domain;

/** An identifier in a provider's namespace; never a Fundleaf row ID. */
public record BankReference(String provider, String value) {}
