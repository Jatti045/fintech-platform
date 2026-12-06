# Naming backend components

Use a business name that communicates responsibility at the call site. Package names show architectural ownership. Add a suffix when it distinguishes roles that would otherwise be easy to confuse.

| Role | Examples | Convention |
| --- | --- | --- |
| HTTP driving adapter | `UserController`, `PlaidController` | Use `Controller` for routed Spring MVC entry points. |
| Infrastructure facade | `TransactionalUserFacade`, `HistoricalRuleFacade` | Use `Facade` for a boundary that presents an operation and hides transaction, translation, or coordination details. |
| Application service | `UserApplicationService` | Name a service for the business capability whose use cases it implements. |
| Dedicated use case | `CompleteAccountSetup`, `GetFinancialReport`, `ExecuteSyncJob` | Prefer an action and its subject. |
| Input and output ports | `BankConnections`, `RunBankSync`, `ProfileImageStorage` | Name the operation or capability. The declaration and package communicate that it is an interface. |
| Persistence adapter | `JpaUserAccountAdapter`, `JdbcPlaidSyncJobs`, `JpaExpenseHistory` | Name the capability and include the persistence technology where it distinguishes the implementation. |
| External adapter | `CloudinaryProfileImageStorage`, `PlaidBankGateway` | Name both the provider and the capability. |
| Domain policy or service | `ClassificationPolicy`, `FinancialReportCalculator` | Use the specific rule or decision the class owns. |
| Entity, value, or factory | `Transaction`, `BankReference`, `SyncCheckpoint` | Use the domain term. When both domain and persistence representations exist, distinguish the persistence representation with a name such as `TransactionRow` or `JpaTransactionEntity`. Reserve `Factory` for a component that actually owns construction. |
| Composition | `UserAccountConfiguration`, `BankingConfiguration` | Name the feature being wired. |

The transaction facade delegates to the application service. The application service depends on ports, and driven adapters implement those contracts. Names aid navigation. The architecture tests enforce dependency direction independently of the suffixes.

Audit reports with commit-specific evidence retain the names at their recorded revisions. The [banking boundary](banking-provider-boundary.md) and [user-account follow-up](../audits/fintech-api/USER_SERVICE_FOLLOW_UP.md) describe their current counterparts.
