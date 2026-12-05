# Backend file inventory

Primary files are from the baseline Git object, with the supplied working-tree specification listed separately. The delta from the saved main tracking ref is independent.

Review depth is explicit. Workflow/source review follows implementation and selected control flow. Boundary/representation review inspects annotations, DTO fields and declarations without claiming an exhaustive behavioral proof. Test scenario and assertion review is source-index level unless marked as specific test source review. Executed means that Surefire recorded the suite. SQL review is static because a disposable database was unavailable. A dash means no individually cited finding.

| Path relative to repository | Lines | Inspection status | Associated findings |
| --- | ---: | --- | --- |
| `.github/workflows/architecture.yml` | 35 | Build, configuration or fixture inspected | O-01 |
| `README.md` | 98 | Build, configuration or fixture inspected | — |
| `docs/architecture/account-setup-completion.md` | 43 | Historical scope and decisions indexed | — |
| `docs/architecture/categorization-historical-apply.md` | 42 | Historical scope and decisions indexed | — |
| `docs/architecture/categorization-policy-preparation.md` | 78 | Historical scope and decisions indexed | — |
| `docs/architecture/categorization-preview-policy.md` | 44 | Historical scope and decisions indexed | — |
| `docs/architecture/classification-policy-extraction.md` | 48 | Historical scope and decisions indexed | — |
| `docs/architecture/clean-architecture-audit-2026-11-17.md` | 792 | Historical scope and decisions indexed | — |
| `docs/architecture/clean-architecture-baseline-2026-11-17.md` | 281 | Historical decision reviewed | — |
| `docs/architecture/clean-architecture-conventions.md` | 160 | Historical decision reviewed | — |
| `docs/architecture/financial-report-read.md` | 59 | Historical scope and decisions indexed | — |
| `docs/architecture/income-profile-read.md` | 44 | Historical scope and decisions indexed | — |
| `docs/architecture/monthly-income-update.md` | 49 | Historical scope and decisions indexed | — |
| `docs/architecture/nonfinite-monthly-income.md` | 26 | Historical scope and decisions indexed | — |
| `docs/architecture/recurring-read-pilot.md` | 61 | Historical scope and decisions indexed | — |
| `docs/architecture/standalone-currency-update.md` | 52 | Historical scope and decisions indexed | — |
| `docs/authoritative-financial-reporting.md` | 77 | Historical decision reviewed | — |
| `docs/background-worker-reliability.md` | 7 | Historical decision reviewed | — |
| `docs/bottom-sheet-audit.md` | 46 | Scoped out / frontend-only narrative | — |
| `docs/database-migrations.md` | 33 | Historical decision reviewed | — |
| `docs/finance-buddy.md` | 56 | Historical decision reviewed | — |
| `docs/fundleaf-rebrand.md` | 41 | Scoped out / frontend-only narrative | — |
| `docs/plaid-connection-recovery.md` | 9 | Historical decision reviewed | — |
| `docs/security/financial-cache-ai-privacy.md` | 110 | Historical decision reviewed | — |
| `docs/transaction-categorization-rules.md` | 116 | Historical decision reviewed | — |
| `fintech-api/.dockerignore` | 47 | Build, configuration or fixture inspected | — |
| `fintech-api/.gitattributes` | 2 | Build, configuration or fixture inspected | — |
| `fintech-api/.gitignore` | 37 | Build, configuration or fixture inspected | — |
| `fintech-api/.mvn/wrapper/maven-wrapper.properties` | 3 | Build, configuration or fixture inspected | — |
| `fintech-api/Dockerfile` | 11 | Build, configuration or fixture inspected | O-01 |
| `fintech-api/docker-compose.yml` | 26 | Build, configuration or fixture inspected | — |
| `fintech-api/fly.toml` | 22 | Build, configuration or fixture inspected | O-01 |
| `fintech-api/mvnw` | 295 | Build, configuration or fixture inspected | — |
| `fintech-api/mvnw.cmd` | 189 | Build, configuration or fixture inspected | — |
| `fintech-api/pom.xml` | 188 | Build, configuration or fixture inspected | B-01, O-01 |
| `fintech-api/seeds/clear_budgets_transactions.sql` | 8 | SQL change reviewed statically | — |
| `fintech-api/seeds/seed_budgets_transactions.sql` | 143 | SQL change reviewed statically | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/FintechApiApplication.java` | 13 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/accountsetup/adapters/persistence/JpaSetupAccountStore.java` | 98 | Workflow/source reviewed | A-04 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/accountsetup/application/CompleteAccountSetup.java` | 45 | Workflow/source reviewed | A-03, D-01 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/accountsetup/application/SetupProfile.java` | 15 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/accountsetup/application/ports/SetupAccountStore.java` | 26 | Workflow/source reviewed | A-04 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/accountsetup/domain/SetupSettings.java` | 23 | Workflow/source reviewed | D-01 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/accountsetup/infrastructure/configuration/AccountSetupConfiguration.java` | 30 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/accountsetup/infrastructure/web/AccountSetupController.java` | 65 | Workflow/source reviewed | A-04 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/ai/AiClientException.java` | 32 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/ai/AiCompletionClient.java` | 19 | Workflow/source reviewed | AI-01 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/ai/OpenAiCompatibleAiClient.java` | 83 | Workflow/source reviewed | AI-01, AI-02 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/buddy/infrastructure/web/BuddyAvailabilityController.java` | 23 | Workflow/source reviewed | AI-01 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/categorization/application/ApplyHistoricalRule.java` | 55 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/categorization/domain/AccountKind.java` | 7 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/categorization/domain/ClassificationPolicy.java` | 158 | Workflow/source reviewed | A-05 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/categorization/infrastructure/HistoricalRuleApplication.java` | 122 | Workflow/source reviewed | A-05, R-01 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/config/AiConfig.java` | 67 | Workflow/source reviewed | AI-01, AI-02 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/config/AsyncConfig.java` | 62 | Workflow/source reviewed | O-03 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/config/CacheConfig.java` | 118 | Workflow/source reviewed | S-03, C-01 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/config/CloudinaryConfig.java` | 32 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/config/CurrencyConfig.java` | 23 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/config/DatabaseMigrations.java` | 41 | Workflow/source reviewed | O-01 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/config/MailConfig.java` | 38 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/config/PlaidConfig.java` | 99 | Workflow/source reviewed | B-06 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/config/SecurityConfig.java` | 115 | Workflow/source reviewed | S-01, S-02, S-05 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/controller/AiPrivacyController.java` | 21 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/controller/AuthController.java` | 64 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/controller/BudgetController.java` | 118 | Workflow/source reviewed | API-01 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/controller/CategorizationRuleController.java` | 84 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/controller/FinancialSummaryController.java` | 66 | Workflow/source reviewed | API-01 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/controller/HealthController.java` | 29 | Workflow/source reviewed | A-02, S-02, O-03 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/controller/InsightController.java` | 70 | Workflow/source reviewed | API-01, AI-01 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/controller/PlaidController.java` | 275 | Workflow/source reviewed | B-01, B-03, S-04, B-06 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/controller/TransactionController.java` | 116 | Workflow/source reviewed | A-01, A-02, API-01 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/controller/UserController.java` | 62 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/currencyupdate/adapters/persistence/JpaCurrencyAccountStore.java` | 83 | Workflow/source reviewed | A-04 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/currencyupdate/application/ChangeAccountCurrency.java` | 40 | Workflow/source reviewed | A-03 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/currencyupdate/application/CurrencyProfile.java` | 15 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/currencyupdate/application/ports/CurrencyAccountStore.java` | 20 | Workflow/source reviewed | A-04 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/currencyupdate/domain/RequestedCurrency.java` | 18 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/currencyupdate/infrastructure/configuration/CurrencyUpdateConfiguration.java` | 30 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/currencyupdate/infrastructure/web/StandaloneCurrencyController.java` | 64 | Workflow/source reviewed | A-04 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/auth/AuthErrorResponse.java` | 6 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/auth/AuthenticatedUser.java` | 13 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/auth/ForgotPasswordRequest.java` | 8 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/auth/GoogleAuthRequest.java` | 4 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/auth/GoogleAuthResponse.java` | 4 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/auth/LoginData.java` | 8 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/auth/LoginRequest.java` | 11 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/auth/LoginResponse.java` | 6 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/auth/ResetPasswordRequest.java` | 19 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/auth/SignupRequest.java` | 15 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/budget/ApplyBudgetSuggestionsResponse.java` | 27 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/budget/ApplySuggestionsRequest.java` | 42 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/budget/BudgetDataResponse.java` | 6 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/budget/BudgetIdResponse.java` | 6 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/budget/BudgetItemResponse.java` | 18 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/budget/BudgetSuggestionsResponse.java` | 37 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/budget/BudgetsResponse.java` | 8 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/budget/CreateBudgetRequest.java` | 18 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/budget/UpdateBudgetRequest.java` | 16 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/common/ApiErrorResponse.java` | 18 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/common/ApiMessageResponse.java` | 6 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/financialSummary/FinancialReportResponse.java` | 17 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/financialSummary/FinancialSummaryResponse.java` | 25 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/insight/MonthlyFinancialContext.java` | 54 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/insight/MonthlyInsightResponse.java` | 20 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/plaid/DisconnectItemResponse.java` | 13 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/plaid/ExchangePublicTokenRequest.java` | 12 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/plaid/ExchangeTokenResponse.java` | 13 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/plaid/LinkTokenResponse.java` | 14 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/plaid/ManualSyncResponse.java` | 18 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/plaid/PlaidItemResponse.java` | 28 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/plaid/PlaidItemsResponse.java` | 16 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/plaid/ReauthCompleteRequest.java` | 13 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/plaid/ReauthCompleteResponse.java` | 15 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/plaid/UpdateLinkTokenRequest.java` | 12 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/recurring/RecurringPaymentsResponse.java` | 63 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/rules/RuleRequest.java` | 7 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/transaction/CreateTransactionRequest.java` | 35 | Boundary/representation inspected | F-01 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/transaction/DeleteTransactionResponse.java` | 18 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/transaction/TransactionDataResponse.java` | 10 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/transaction/TransactionQueryParams.java` | 30 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/transaction/TransactionsResponse.java` | 96 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/transaction/UpdateTransactionRequest.java` | 25 | Boundary/representation inspected | F-01 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/user/AiPrivacyResponse.java` | 8 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/user/ChangePasswordRequest.java` | 12 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/user/CompleteSetupRequest.java` | 14 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/user/CurrentUserResponse.java` | 8 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/user/ProfilePictureUploadResponse.java` | 6 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/user/ProfilePictureUserResponse.java` | 15 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/user/UpdateAiPrivacyRequest.java` | 5 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/user/UpdateCurrencyRequest.java` | 8 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/user/UpdateMonthlyIncomeRequest.java` | 10 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/user/UserDataResponse.java` | 6 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/dto/user/UserSummaryResponse.java` | 15 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/exception/GlobalExceptionHandler.java` | 111 | Workflow/source reviewed | S-02 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/incomeprofile/adapters/persistence/JpaIncomeProfileReader.java` | 56 | Workflow/source reviewed | F-02 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/incomeprofile/application/GetMonthlyIncomeProfile.java` | 24 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/incomeprofile/application/MonthlyIncomeProfile.java` | 15 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/incomeprofile/application/ports/IncomeProfileReader.java` | 14 | Workflow/source reviewed | F-02 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/incomeprofile/domain/IncomeMonth.java` | 38 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/incomeprofile/infrastructure/configuration/IncomeProfileConfiguration.java` | 20 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/incomeprofile/infrastructure/web/MonthlyIncomeProfileController.java` | 59 | Workflow/source reviewed | A-04 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/incomeupdate/adapters/persistence/JpaIncomeBaselineStore.java` | 64 | Workflow/source reviewed | A-04 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/incomeupdate/application/IncomeUpdateProfile.java` | 15 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/incomeupdate/application/UpdateIncomeBaseline.java` | 26 | Workflow/source reviewed | A-03, D-01 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/incomeupdate/application/ports/IncomeBaselineStore.java` | 17 | Workflow/source reviewed | A-04 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/incomeupdate/domain/IncomeBaselineChange.java` | 28 | Workflow/source reviewed | F-01, D-01 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/incomeupdate/infrastructure/configuration/IncomeUpdateConfiguration.java` | 24 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/incomeupdate/infrastructure/web/MonthlyIncomeUpdateController.java` | 71 | Workflow/source reviewed | A-04 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/model/AuthProvider.java` | 6 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/model/Budget.java` | 86 | Workflow/source reviewed | A-03 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/model/CategorizationRule.java` | 27 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/model/FailedWebhook.java` | 55 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/model/PasswordResetToken.java` | 52 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/model/PendingClassificationHandoff.java` | 15 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/model/PlaidItem.java` | 102 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/model/PlaidItemStatus.java` | 15 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/model/RuleApplication.java` | 13 | Workflow/source reviewed | A-05, R-01 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/model/Transaction.java` | 211 | Workflow/source reviewed | A-03, F-04, F-05, F-06 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/model/TransactionCategory.java` | 11 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/model/TransactionType.java` | 7 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/model/User.java` | 93 | Workflow/source reviewed | A-03, S-01 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/model/UserMonthlyIncome.java` | 55 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/recurring/adapters/persistence/JpaExpenseHistory.java` | 34 | Workflow/source reviewed | A-03 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/recurring/application/GetRecurringPayments.java` | 32 | Workflow/source reviewed | A-03 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/recurring/domain/ExpenseObservation.java` | 12 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/recurring/domain/RecurringPayment.java` | 42 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/recurring/domain/RecurringPaymentDetector.java` | 452 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/recurring/domain/repositories/ExpenseHistory.java` | 10 | Workflow/source reviewed | A-03 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/recurring/infrastructure/cache/CachedRecurringPayments.java` | 48 | Workflow/source reviewed | S-03, C-01 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/recurring/infrastructure/configuration/RecurringPaymentsConfiguration.java` | 22 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/recurring/infrastructure/web/RecurringPaymentController.java` | 34 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/reporting/adapters/persistence/JdbcFinancialFactsReader.java` | 104 | Workflow/source reviewed | F-02 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/reporting/application/GetFinancialReport.java` | 37 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/reporting/application/ports/FinancialFactsReader.java` | 12 | Workflow/source reviewed | F-02 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/reporting/domain/FinancialFacts.java` | 32 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/reporting/domain/FinancialReportCalculator.java` | 203 | Workflow/source reviewed | F-01 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/reporting/domain/FinancialReportResult.java` | 59 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/reporting/infrastructure/SnapshotFinancialReports.java` | 112 | Workflow/source reviewed | A-03, A-05 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/reporting/infrastructure/configuration/FinancialReportingConfiguration.java` | 27 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/reporting/infrastructure/web/FinancialReportController.java` | 48 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/repository/BudgetRepository.java` | 95 | Workflow/source reviewed | A-03, F-02, A-06 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/repository/CategorizationRuleRepository.java` | 8 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/repository/FailedWebhookRepository.java` | 11 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/repository/PasswordResetTokenRepository.java` | 22 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/repository/PendingClassificationHandoffRepository.java` | 8 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/repository/PlaidItemRepository.java` | 135 | Workflow/source reviewed | B-03, B-07 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/repository/RuleApplicationRepository.java` | 8 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/repository/TransactionRepository.java` | 114 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/repository/TransactionSubmissionRepository.java` | 64 | Workflow/source reviewed | S-04 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/repository/UserMonthlyIncomeRepository.java` | 24 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/repository/UserRepository.java` | 40 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/security/JsonAuthenticationEntryPoint.java` | 28 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/security/JwtAuthenticationFilter.java` | 131 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/security/JwtService.java` | 183 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/security/RecoveryClientSource.java` | 44 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/security/TokenAuthenticationException.java` | 23 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/AiPrivacyService.java` | 61 | Workflow/source reviewed | AI-01, AI-02 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/AuthService.java` | 199 | Workflow/source reviewed | S-01, S-05 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/BudgetService.java` | 392 | Workflow/source reviewed | A-01, API-01, F-02, F-04, F-07 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/BudgetSuggestionService.java` | 262 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/CategorizationRuleService.java` | 466 | Workflow/source reviewed | A-01, R-01 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/CategoryNormalizer.java` | 120 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/CloudinaryService.java` | 79 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/CurrencyConversionService.java` | 119 | Workflow/source reviewed | F-01, F-05 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/EmailService.java` | 44 | Workflow/source reviewed | O-02 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/EncryptionService.java` | 108 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/FinancialCacheInvalidator.java` | 141 | Boundary/representation inspected | S-04, C-01 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/FinancialReportService.java` | 21 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/FinancialSummaryService.java` | 42 | Workflow/source reviewed | S-03, C-01, A-06 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/IncomeCalculationService.java` | 77 | Workflow/source reviewed | F-02, A-06 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/InternalTransferReconciliationService.java` | 248 | Workflow/source reviewed | A-02, B-01, B-05 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/MonthlyIncomeService.java` | 87 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/MonthlyInsightService.java` | 225 | Workflow/source reviewed | AI-02 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PasswordRecoveryRateLimiter.java` | 79 | Workflow/source reviewed | S-05 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PasswordRecoveryService.java` | 112 | Workflow/source reviewed | O-02 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PendingClassificationBridge.java` | 44 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidCategoryFormatter.java` | 107 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidConnectionService.java` | 252 | Workflow/source reviewed | B-01, B-04 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidPaginationMutationException.java` | 11 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidRefundDetector.java` | 44 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidRevocationClient.java` | 75 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidRevocationJobService.java` | 103 | Workflow/source reviewed | O-03 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidRevocationWorker.java` | 80 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidService.java` | 692 | Workflow/source reviewed | F-03, B-01, B-05, S-04 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidSyncDeferredException.java` | 18 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidSyncJobService.java` | 292 | Workflow/source reviewed | B-03, O-03 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidSyncJobWorker.java` | 147 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidSyncLeaseStore.java` | 113 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidSyncLockService.java` | 136 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidTransactionIngestService.java` | 652 | Workflow/source reviewed | F-03, F-05, B-01, F-06 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidTransactionSyncService.java` | 259 | Workflow/source reviewed | B-05, B-07 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidTransferDetector.java` | 114 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidWebhookService.java` | 281 | Workflow/source reviewed | B-03, S-04 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidWebhookVerificationService.java` | 205 | Workflow/source reviewed | B-06 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/ProfileImageCleanupJobs.java` | 91 | Workflow/source reviewed | O-02, O-03 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/ProfileImageCleanupWorker.java` | 66 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/ProfilePictureStore.java` | 34 | Workflow/source reviewed | O-02 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/StalePlaidSyncPageException.java` | 8 | Boundary/representation inspected | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/TransactionClassificationService.java` | 216 | Workflow/source reviewed | F-02, A-05 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/TransactionService.java` | 910 | Workflow/source reviewed | A-01, A-02, API-01, API-02, F-01, F-02, F-04, F-06, F-07 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/UploadValidationService.java` | 41 | Workflow/source reviewed | — |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/service/UserService.java` | 252 | Workflow/source reviewed | A-03, O-02 |
| `fintech-api/src/main/java/com/fintechapp/fintech_api/shared/domain/CurrencyChange.java` | 16 | Workflow/source reviewed | — |
| `fintech-api/src/main/resources/application.properties` | 97 | Build, configuration or fixture inspected | — |
| `fintech-api/src/main/resources/db/historical/V15__detach_income_from_budgets.sql` | 10 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V10__drop_icon_columns.sql` | 6 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V11__make_transaction_budget_nullable.sql` | 4 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V12__add_budget_auto_created.sql` | 5 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V14__add_transaction_is_transfer.sql` | 16 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V15_1__detach_income_from_budgets.sql` | 10 | SQL change reviewed statically | F-07 |
| `fintech-api/src/main/resources/db/migration/V15__add_plaid_transaction_metadata.sql` | 11 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V16_1__guard_legacy_goal_removal.sql` | 9 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V16__add_plaid_item_health_and_failed_webhooks.sql` | 28 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V17__remove_goals_feature.sql` | 20 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V18__add_unique_budget_user_category_month.sql` | 138 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V19__case_insensitive_budget_category_unique.sql` | 130 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V1__init_fintech_schema.sql` | 82 | SQL change reviewed statically | F-01, F-04 |
| `fintech-api/src/main/resources/db/migration/V20__retain_plaid_transaction_lifecycle.sql` | 4 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V21__repair_explicit_plaid_refunds.sql` | 34 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V22__durable_plaid_sync_jobs.sql` | 29 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V23__ai_processing_consent.sql` | 3 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V24__transaction_categorization_rules.sql` | 47 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V25__password_recovery_limits.sql` | 8 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V26__user_session_version.sql` | 3 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V27__user_update_version.sql` | 2 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V28__durable_plaid_revocations.sql` | 18 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V29__transaction_submissions.sql` | 15 | SQL change reviewed statically | S-04 |
| `fintech-api/src/main/resources/db/migration/V2__add_profile_pic_public_id.sql` | 13 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V30__plaid_connection_and_sync_recovery.sql` | 18 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V31__profile_image_cleanup.sql` | 14 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V32__align_application_schema.sql` | 7 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V33__transaction_preview_order.sql` | 3 | SQL change reviewed statically | API-02 |
| `fintech-api/src/main/resources/db/migration/V34__first_time_account_setup.sql` | 3 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V35__classify_credit_card_repayments.sql` | 28 | SQL change reviewed statically | F-02 |
| `fintech-api/src/main/resources/db/migration/V3__add_base_currency_to_transactions.sql` | 15 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V4__add_monthly_income_to_users.sql` | 10 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V5__add_goal_allocations_table.sql` | 15 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V6__add_user_monthly_incomes_table.sql` | 16 | SQL change reviewed statically | F-01 |
| `fintech-api/src/main/resources/db/migration/V7__drop_monthly_income_from_users.sql` | 24 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V8__add_auth_provider_to_users.sql` | 2 | SQL change reviewed statically | — |
| `fintech-api/src/main/resources/db/migration/V9__add_plaid_tables.sql` | 24 | SQL change reviewed statically | — |
| `fintech-api/src/test/README.md` | 38 | Build, configuration or fixture inspected | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/FintechApiApplicationTests.java` | 15 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/accountsetup/SetupPolicyTest.java` | 93 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/ai/AiLoggingSafetyTest.java` | 41 | Test source reviewed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/architecture/ArchitecturePolicy.java` | 267 | Test source reviewed / runtime excluded | A-05 |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/architecture/ArchitecturePolicyTest.java` | 328 | Test source reviewed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/architecture/ArchitectureTest.java` | 161 | Test source reviewed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/categorization/application/ApplyHistoricalRuleTest.java` | 93 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/categorization/domain/ClassificationPolicyTest.java` | 197 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/categorization/domain/HistoricalPreviewPolicyTest.java` | 56 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/config/DatabaseMigrationsIntegrationTest.java` | 261 | Test source reviewed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/controller/AuthControllerSecurityTest.java` | 181 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/controller/BuddyReleaseControlsTest.java` | 45 | Test source reviewed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/controller/PlaidWebhookSecurityTest.java` | 185 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/currencyupdate/CurrencyPolicyTest.java` | 74 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/currencyupdate/StandaloneCurrencyControllerTest.java` | 183 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/exception/GlobalExceptionHandlerTest.java` | 108 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/incomeprofile/MonthlyIncomeProfileTest.java` | 76 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/incomeupdate/IncomeBaselinePolicyTest.java` | 84 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/cache/FinancialCacheIntegrationTest.java` | 935 | Test source reviewed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/cache/FinancialCacheRedisUnavailableIntegrationTest.java` | 72 | Test source reviewed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/controller/AccountSetupIntegrationTest.java` | 447 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/controller/AiPrivacyIntegrationTest.java` | 203 | Test source reviewed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/controller/AuthControllerIntegrationTest.java` | 190 | Test source reviewed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/controller/BudgetControllerIntegrationTest.java` | 279 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/controller/BudgetSuggestionsIntegrationTest.java` | 235 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/controller/FinancialReportIntegrationTest.java` | 442 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/controller/FinancialSummaryControllerIntegrationTest.java` | 223 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/controller/HealthControllerIntegrationTest.java` | 21 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/controller/MonthlyIncomeReadIntegrationTest.java` | 152 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/controller/MonthlyIncomeUpdateIntegrationTest.java` | 295 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/controller/PasswordRecoverySecurityIntegrationTest.java` | 255 | Test source reviewed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/controller/PlaidConnectionAccessIntegrationTest.java` | 336 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/controller/PlaidControllerIntegrationTest.java` | 359 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/controller/RecurringPaymentIntegrationTest.java` | 181 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/controller/SessionRevocationIntegrationTest.java` | 225 | Test source reviewed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/controller/StandaloneCurrencyIntegrationTest.java` | 257 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/controller/TransactionControllerIntegrationTest.java` | 628 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/controller/TransactionSubmissionIntegrationTest.java` | 133 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/controller/UserControllerIntegrationTest.java` | 347 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/BudgetMonthIntegrityIntegrationTest.java` | 264 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/BudgetSpentConcurrencyIntegrationTest.java` | 292 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/CategorizationConcurrencyIntegrationTest.java` | 258 | Test source reviewed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/CategorizationRulesIntegrationTest.java` | 692 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/ClassificationPersistenceCharacterizationTest.java` | 336 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/CurrencyFinancialStateIntegrationTest.java` | 341 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/HistoricalPreviewGoldenIntegrationTest.java` | 242 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/InternalTransferAccountingIntegrationTest.java` | 319 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/PlaidCreditCardPaymentIntegrationTest.java` | 260 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/PlaidItemHealthConcurrencyIntegrationTest.java` | 167 | Test source reviewed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/PlaidRefundAccountingIntegrationTest.java` | 224 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/PlaidRevocationIntegrationTest.java` | 662 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/PlaidSyncDistributedLockIntegrationTest.java` | 315 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/PlaidSyncFencingIntegrationTest.java` | 637 | Test source reviewed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/PlaidSyncJobServiceIntegrationTest.java` | 384 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/PlaidTransactionDedupIntegrationTest.java` | 1314 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/UserUpdateConcurrencyIntegrationTest.java` | 465 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/support/BaseIntegrationTest.java` | 146 | Test source reviewed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/support/TestJwtUtil.java` | 35 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/recurring/RecurringPaymentReadTest.java` | 53 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/reporting/FinancialReportPolicyTest.java` | 97 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/security/JwtServiceTest.java` | 89 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/security/RecoveryClientSourceTest.java` | 37 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/BudgetAutoCreateConcurrencyIntegrationTest.java` | 314 | Scenario + assertion indexed / runtime excluded | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/BudgetServiceApplySuggestionsTest.java` | 181 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/BudgetSuggestionServiceTest.java` | 258 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/ClassificationCharacterizationTest.java` | 163 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/CloudinaryServiceTest.java` | 26 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/CurrencyConversionServiceTest.java` | 129 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/EncryptionServiceTest.java` | 150 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/FinancialCacheCommitBoundaryTest.java` | 51 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/FinancialSummaryServiceTest.java` | 25 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/IncomeCalculationServiceTest.java` | 170 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/MonthlyInsightServiceTest.java` | 289 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidCategoryFormatterTest.java` | 95 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidInternalTransferReconciliationTest.java` | 333 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidRefundDetectorTest.java` | 32 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidRevocationClientTest.java` | 143 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidServiceTest.java` | 623 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidSyncJobWorkerTest.java` | 70 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidSyncLockServiceTest.java` | 226 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidSyncTransactionBoundaryTest.java` | 267 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidTransactionIngestServiceTest.java` | 857 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidTransactionSyncServiceTest.java` | 471 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidTransferDetectorTest.java` | 150 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidWebhookServiceTest.java` | 258 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidWebhookVerificationServiceTest.java` | 212 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/RecurringPaymentServiceTest.java` | 391 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/TransactionServiceTest.java` | 470 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/java/com/fintechapp/fintech_api/service/TransferCacheInvalidationTest.java` | 35 | Scenario + assertion indexed and executed | — |
| `fintech-api/src/test/resources/application-test.properties` | 40 | Build, configuration or fixture inspected | — |
| `fintech-api/src/test/resources/architecture/legacy-classes.tsv` | 235 | Build, configuration or fixture inspected | — |
| `fintech-api/src/test/resources/architecture/legacy-violations.txt` | 2221 | Build, configuration or fixture inspected | — |
| `fintech-api/src/test/resources/architecture/migration-status.tsv` | 11 | Build, configuration or fixture inspected | — |
| `fintech-api/src/test/resources/categorization/historical-preview-golden.jsonl` | 4 | Build, configuration or fixture inspected | — |
| `fintech-api/src/test/resources/categorization/historical-preview-hashes.txt` | 3 | Build, configuration or fixture inspected | — |
| `docs/ARCHITECTURE_AUDIT_SPEC.md` | 2496 | Supplied working-tree specification read in full | — |

## Saved origin/main comparison

A rename is a path-level change. Removed primary files retain their primary inventory and evidence.

| Change | Path(s) | Status at tracking ref | Associated findings |
| --- | --- | --- | --- |
| A | `docs/architecture/banking-provider-boundary.md` | Historical decision reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/adapters/persistence/JdbcBankConnectionStore.java` | Boundary/representation inspected | B-02, B-03, B-04 |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/adapters/persistence/JdbcSyncSequenceStore.java` | Boundary/representation inspected | B-02, B-05 |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/adapters/persistence/JpaSyncConnectionState.java` | Boundary/representation inspected | B-07 |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/adapters/persistence/PlaidRevocationJobService.java` | Workflow/source reviewed | O-03 |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/adapters/persistence/PlaidSyncJobService.java` | Workflow/source reviewed | B-03, O-03 |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/adapters/persistence/PlaidSyncLeaseStore.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/adapters/plaid/PlaidBankGateway.java` | Workflow/source reviewed | F-03, B-02 |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/adapters/plaid/PlaidCategoryFormatter.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/adapters/plaid/PlaidRevocationClient.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/adapters/plaid/PlaidTaxonomy.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/adapters/plaid/PlaidTransferDetector.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/ApplyBankEvent.java` | Boundary/representation inspected | B-02, B-03 |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/BankSyncSequence.java` | Workflow/source reviewed | B-02, B-05 |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/ExecuteSyncJob.java` | Boundary/representation inspected | B-02 |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/ManageBankConnections.java` | Boundary/representation inspected | B-02, B-03, B-04 |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/api/BankConnections.java` | Workflow/source reviewed | B-02, B-03, B-04 |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/api/BankLedgerMaintenance.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/api/BankingFailure.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/api/HandleBankEvent.java` | Boundary/representation inspected | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/api/ProcessSyncJob.java` | Boundary/representation inspected | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/api/RemoveOwnerBankConnections.java` | Boundary/representation inspected | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/api/RunBankSync.java` | Boundary/representation inspected | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/ports/BankLinkGateway.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/ports/BankRevocationGateway.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/ports/BankTransactionFeed.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/ports/ConnectionHealthStore.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/ports/ConnectionStore.java` | Workflow/source reviewed | B-02, B-03, B-04 |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/ports/OwnerBankConnectionStore.java` | Boundary/representation inspected | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/ports/ProviderFailure.java` | Boundary/representation inspected | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/ports/RevocationJobs.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/ports/SyncConnectionState.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/ports/SyncFailurePolicy.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/ports/SyncJobs.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/ports/SyncLeaseStore.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/application/ports/SyncSequenceStore.java` | Workflow/source reviewed | B-02, B-05 |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/domain/BankCredential.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/domain/BankLinkSession.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/domain/BankReference.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/domain/ConnectionAccess.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/domain/ImportedLedgerTreatment.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/domain/ImportedTransaction.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/domain/InternalTransferPairs.java` | Boundary/representation inspected | B-05 |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/domain/SyncCheckpoint.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/infrastructure/configuration/BankingConfiguration.java` | Workflow/source reviewed | B-02, B-03 |
| R081 | `fintech-api/src/main/java/com/fintechapp/fintech_api/service/InternalTransferReconciliationService.java` → `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/infrastructure/ledger/InternalTransferReconciliationService.java` | Workflow/source reviewed | A-02, B-01, B-05 |
| R088 | `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidTransactionIngestService.java` → `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/infrastructure/ledger/PlaidTransactionIngestService.java` | Workflow/source reviewed | F-03, F-05, B-01, F-06 |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/infrastructure/sync/PlaidRevocationWorker.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/infrastructure/sync/PlaidService.java` | Workflow/source reviewed | F-03, B-01, B-05, S-04 |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/infrastructure/sync/PlaidSyncJobWorker.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/infrastructure/sync/PlaidSyncLockService.java` | Workflow/source reviewed | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/infrastructure/sync/PlaidTransactionSyncService.java` | Workflow/source reviewed | B-05, B-07 |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/infrastructure/sync/SpringSyncFailurePolicy.java` | Boundary/representation inspected | — |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/infrastructure/web/BankingHttpErrors.java` | Workflow/source reviewed | — |
| R072 | `fintech-api/src/main/java/com/fintechapp/fintech_api/controller/PlaidController.java` → `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/infrastructure/web/PlaidController.java` | Workflow/source reviewed | B-01, B-03, S-04, B-06 |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/infrastructure/web/PlaidWebhookService.java` | Workflow/source reviewed | B-03, S-04 |
| A | `fintech-api/src/main/java/com/fintechapp/fintech_api/banking/infrastructure/web/PlaidWebhookVerificationService.java` | Workflow/source reviewed | B-06 |
| D | `fintech-api/src/main/java/com/fintechapp/fintech_api/categorization/domain/AccountKind.java` | Removed in tracking ref; primary evidence retained | — |
| M | `fintech-api/src/main/java/com/fintechapp/fintech_api/config/PlaidConfig.java` | Workflow/source reviewed | B-06 |
| M | `fintech-api/src/main/java/com/fintechapp/fintech_api/service/CurrencyConversionService.java` | Workflow/source reviewed | F-01, F-05 |
| D | `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidCategoryFormatter.java` | Removed in tracking ref; primary evidence retained | — |
| D | `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidConnectionService.java` | Removed in tracking ref; primary evidence retained | B-01, B-04 |
| D | `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidRefundDetector.java` | Removed in tracking ref; primary evidence retained | — |
| D | `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidRevocationClient.java` | Removed in tracking ref; primary evidence retained | — |
| D | `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidRevocationJobService.java` | Removed in tracking ref; primary evidence retained | O-03 |
| D | `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidRevocationWorker.java` | Removed in tracking ref; primary evidence retained | — |
| D | `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidService.java` | Removed in tracking ref; primary evidence retained | F-03, B-01, B-05, S-04 |
| D | `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidSyncJobService.java` | Removed in tracking ref; primary evidence retained | B-03, O-03 |
| D | `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidSyncJobWorker.java` | Removed in tracking ref; primary evidence retained | — |
| D | `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidSyncLeaseStore.java` | Removed in tracking ref; primary evidence retained | — |
| D | `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidSyncLockService.java` | Removed in tracking ref; primary evidence retained | — |
| D | `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidTransactionSyncService.java` | Removed in tracking ref; primary evidence retained | B-05 |
| D | `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidTransferDetector.java` | Removed in tracking ref; primary evidence retained | — |
| D | `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidWebhookService.java` | Removed in tracking ref; primary evidence retained | B-03, S-04 |
| D | `fintech-api/src/main/java/com/fintechapp/fintech_api/service/PlaidWebhookVerificationService.java` | Removed in tracking ref; primary evidence retained | B-06 |
| M | `fintech-api/src/main/java/com/fintechapp/fintech_api/service/TransactionService.java` | Workflow/source reviewed | A-01, A-02, API-01, API-02, F-01, F-02, F-04, F-06, F-07 |
| M | `fintech-api/src/main/java/com/fintechapp/fintech_api/service/UserService.java` | Workflow/source reviewed | A-03, O-02 |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/architecture/ArchitecturePolicy.java` | Test source reviewed / runtime excluded | A-05 |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/architecture/ArchitecturePolicyTest.java` | Test source reviewed and executed | — |
| A | `fintech-api/src/test/java/com/fintechapp/fintech_api/banking/application/BankSyncSequenceTest.java` | Scenario + assertion indexed and executed | — |
| A | `fintech-api/src/test/java/com/fintechapp/fintech_api/banking/application/ManageBankConnectionsTest.java` | Scenario + assertion indexed and executed | — |
| A | `fintech-api/src/test/java/com/fintechapp/fintech_api/banking/infrastructure/BankingCompositionTest.java` | Scenario + assertion indexed and executed | — |
| A | `fintech-api/src/test/java/com/fintechapp/fintech_api/banking/infrastructure/RevocationCredentialTest.java` | Scenario + assertion indexed and executed | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/controller/PlaidWebhookSecurityTest.java` | Scenario + assertion indexed and executed | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/controller/PlaidConnectionAccessIntegrationTest.java` | Scenario + assertion indexed / runtime excluded | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/controller/PlaidControllerIntegrationTest.java` | Scenario + assertion indexed / runtime excluded | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/BudgetMonthIntegrityIntegrationTest.java` | Scenario + assertion indexed / runtime excluded | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/BudgetSpentConcurrencyIntegrationTest.java` | Scenario + assertion indexed / runtime excluded | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/CategorizationConcurrencyIntegrationTest.java` | Test source reviewed / runtime excluded | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/CategorizationRulesIntegrationTest.java` | Scenario + assertion indexed / runtime excluded | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/InternalTransferAccountingIntegrationTest.java` | Scenario + assertion indexed / runtime excluded | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/PlaidCreditCardPaymentIntegrationTest.java` | Scenario + assertion indexed / runtime excluded | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/PlaidItemHealthConcurrencyIntegrationTest.java` | Test source reviewed / runtime excluded | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/PlaidRefundAccountingIntegrationTest.java` | Scenario + assertion indexed / runtime excluded | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/PlaidRevocationIntegrationTest.java` | Scenario + assertion indexed / runtime excluded | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/PlaidSyncDistributedLockIntegrationTest.java` | Scenario + assertion indexed / runtime excluded | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/PlaidSyncFencingIntegrationTest.java` | Test source reviewed / runtime excluded | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/PlaidSyncJobServiceIntegrationTest.java` | Scenario + assertion indexed / runtime excluded | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/integration/service/PlaidTransactionDedupIntegrationTest.java` | Scenario + assertion indexed / runtime excluded | — |
| A | `fintech-api/src/test/java/com/fintechapp/fintech_api/service/BankingTestWiring.java` | Scenario + assertion indexed / runtime excluded | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/service/BudgetAutoCreateConcurrencyIntegrationTest.java` | Scenario + assertion indexed / runtime excluded | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidCategoryFormatterTest.java` | Scenario + assertion indexed and executed | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidInternalTransferReconciliationTest.java` | Scenario + assertion indexed and executed | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidRefundDetectorTest.java` | Scenario + assertion indexed and executed | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidRevocationClientTest.java` | Scenario + assertion indexed and executed | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidServiceTest.java` | Scenario + assertion indexed and executed | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidSyncJobWorkerTest.java` | Scenario + assertion indexed and executed | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidSyncLockServiceTest.java` | Scenario + assertion indexed and executed | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidSyncTransactionBoundaryTest.java` | Scenario + assertion indexed and executed | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidTransactionIngestServiceTest.java` | Scenario + assertion indexed and executed | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidTransactionSyncServiceTest.java` | Scenario + assertion indexed and executed | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidTransferDetectorTest.java` | Scenario + assertion indexed and executed | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidWebhookServiceTest.java` | Scenario + assertion indexed and executed | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/service/PlaidWebhookVerificationServiceTest.java` | Scenario + assertion indexed and executed | — |
| M | `fintech-api/src/test/java/com/fintechapp/fintech_api/service/TransactionServiceTest.java` | Scenario + assertion indexed and executed | — |
| M | `fintech-api/src/test/resources/architecture/legacy-classes.tsv` | Build, configuration or fixture inspected | — |
| M | `fintech-api/src/test/resources/architecture/legacy-violations.txt` | Build, configuration or fixture inspected | — |
| M | `fintech-api/src/test/resources/architecture/migration-status.tsv` | Build, configuration or fixture inspected | — |

## Inspection totals

- Build, configuration or fixture inspected — 20
- Historical scope and decisions indexed — 12
- Historical decision reviewed — 9
- Scoped out / frontend-only narrative — 2
- SQL change reviewed statically — 39
- Boundary/representation inspected — 58
- Workflow/source reviewed — 148
- Scenario + assertion indexed / runtime excluded — 32
- Scenario + assertion indexed and executed — 41
- Test source reviewed and executed — 4
- Test source reviewed / runtime excluded — 12
