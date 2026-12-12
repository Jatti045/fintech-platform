package com.fintechapp.fintech_api.infrastructure;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class DatabaseReadiness {
  private final JdbcTemplate jdbc;

  public DatabaseReadiness(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  public boolean available() {
    try {
      return Integer.valueOf(1).equals(jdbc.queryForObject("SELECT 1", Integer.class));
    } catch (RuntimeException unavailable) {
      return false;
    }
  }
}
