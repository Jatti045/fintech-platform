# Fundleaf — Comprehensive Backend Software Design and Architecture Audit

## 1. Role and objective

Act as a principal software engineer, senior software architect, domain-driven design specialist, and rigorous independent code reviewer.

Your task is to perform an exhaustive software design and architecture audit of Fundleaf, concentrating exclusively on the `fintech-api` backend, implemented using Java and Spring Boot.

The objective is not simply to determine whether the application works. The objective is to determine whether the application is designed correctly, whether its architecture is sustainable, and whether its implementation conforms to established software engineering principles, particularly those taught in SEG 3102 — Software Design and Architecture at the University of Ottawa.

I want Fundleaf to become a production-quality, maintainable, extensible, testable, secure, and well-architected financial application.

Investigate everything that prevents the backend from achieving this objective.

Do not limit your investigation to obvious bugs, compilation failures, or superficial code quality issues. An application can compile, pass every existing test, and still have fundamentally poor architecture.

Challenge existing architectural decisions. Do not assume that existing code is correct merely because it is already implemented, documented, tested, or deployed.

## 2. Scope and operating instructions

The primary scope is the entire `fintech-api` backend.

Inspect all relevant:

- Java source files and packages.
- Domain models.
- Application services and use cases.
- Controllers and API endpoints.
- Interfaces and implementations.
- Repositories and persistence adapters.
- Factories and object creation mechanisms.
- DTOs, converters, and mappers.
- External service integrations.
- Plaid integration.
- Finance Buddy and AI provider integrations.
- Authentication and authorization.
- Database entities and relationships.
- Database queries and Flyway migrations.
- Caching mechanisms.
- Scheduled and asynchronous tasks.
- Event publishers and listeners.
- Exception handling.
- Application configuration.
- Dependency declarations and build configuration.
- Unit, integration, contract, and end-to-end tests.
- Docker and deployment configuration.
- CI/CD configuration relevant to the backend.
- Existing architecture documentation and technical decisions.

Inspect other parts of the repository only when necessary to understand backend contracts, dependencies, or compatibility requirements. Do not conduct a frontend audit.

Determine the actual technologies, versions, features, and architecture present in the repository. Do not rely on assumptions.

This is an investigation and reporting task.

**Do not refactor production code, modify application behavior, change database migrations, deploy the application, commit changes, or push to GitHub.** You may create the requested audit documentation and run safe local verification commands.

Preserve all existing uncommitted work.

## 3. Audit methodology

Before producing conclusions:

1. Understand the application's purpose and business capabilities.
2. Read relevant README files, architectural documentation, and specifications.
3. Identify the actual package structure and module responsibilities.
4. Inspect the build configuration and external dependencies.
5. Construct an inventory of backend components.
6. Analyze static dependencies between packages, modules, and classes.
7. Identify every externally accessible entry point.
8. Trace important use cases from their entry points to their final persistence operations and external side effects.
9. Identify where business rules are implemented.
10. Identify transaction boundaries and consistency guarantees.
11. Inspect tests and determine what they actually verify.
12. Compare the implemented architecture against the intended architecture.
13. Identify violations, weaknesses, questionable decisions, unnecessary complexity, missing abstractions, and opportunities for improvement.
14. Develop a proposed target architecture and an incremental remediation strategy.

Do not stop after finding a handful of problems.

Maintain a coverage inventory indicating which packages, classes, endpoints, integrations, configuration files, and test suites were inspected.

Every material finding must be supported by actual repository evidence.

Never fabricate a class, dependency, behavior, test result, or architectural violation.

If something cannot be verified, explicitly mark it as unverified.

---

# PART I — SOFTWARE DESIGN PRINCIPLES

## 4. Single Responsibility Principle (SRP)

Investigate whether every class, module, and component has a clearly defined responsibility and an appropriate reason to change.

Identify:

- God classes and God services.
- Classes responsible for unrelated business capabilities.
- Controllers containing business logic.
- Services responsible for validation, persistence, external communication, mapping, and business rules simultaneously.
- Domain entities responsible for infrastructure operations.
- Repositories performing unrelated business operations.
- Utility classes that have become collections of unrelated functionality.
- Classes that frequently change for unrelated reasons.
- Excessively large methods.
- Modules that combine multiple concerns.
- Configuration classes containing application logic.

For each violation, explain the distinct responsibilities currently mixed together and how they should be separated.

Do not mechanically split classes based on line count. Evaluate their reasons to change and their cohesion.

## 5. Open/Closed Principle (OCP)

Determine whether the application can be extended without repeatedly modifying existing, stable business logic.

Investigate:

- Large conditional statements selecting implementations.
- Repeated provider-specific `if/else` and `switch` statements.
- Hardcoded transaction classification logic.
- Hardcoded integration selection.
- Hardcoded AI model or provider behavior.
- Business logic that must change whenever a new provider is introduced.
- Feature additions that require unrelated existing classes to be modified.
- Repeated modifications to central services whenever a new capability is introduced.

Perform hypothetical change-impact analyses:

- Add another banking data provider alongside Plaid.
- Add another AI provider alongside the existing Finance Buddy integration.
- Add another transaction classification strategy.
- Add a new notification provider.
- Introduce another supported currency, if applicable.
- Introduce another budgeting strategy, if justified by the domain.

For each scenario, determine exactly which existing classes would need to change.

Distinguish legitimate modification of business requirements from unnecessary modification caused by poor extensibility.

Recommend abstractions only for meaningful or foreseeable variation points.

## 6. Liskov Substitution Principle (LSP)

Audit all inheritance relationships and interface implementations.

Determine whether every implementation can safely substitute for its abstraction without violating the expectations of its clients.

Inspect:

- Implementations that throw `UnsupportedOperationException`.
- Implementations that return unexpected null values.
- Implementations that require additional conditions not specified by their interfaces.
- Implementations that provide weaker guarantees than their interfaces promise.
- Inconsistent exception behavior.
- Incorrect inheritance relationships.
- Implementations that violate established invariants.
- Stubs and mocks whose behavior differs materially from production implementations.

Use design-by-contract reasoning.

A subtype must not strengthen preconditions, weaken postconditions, or violate the invariants established by its abstraction.

Evaluate behavioral substitutability, not merely whether Java permits the inheritance relationship.

Pay particular attention to interchangeable banking providers, AI providers, repository implementations, and test doubles.

## 7. Interface Segregation Principle (ISP)

Investigate whether clients depend only on the operations they actually need.

Identify:

- Fat interfaces.
- Interfaces representing multiple unrelated capabilities.
- Implementations forced to implement irrelevant methods.
- Generic service interfaces with excessive responsibilities.
- Provider abstractions exposing unsupported or unrelated operations.
- Repositories exposing unnecessary operations.
- Use cases depending on capabilities they never invoke.

Determine whether interfaces should be divided into smaller, capability-oriented abstractions.

Do not introduce unnecessary interfaces for every class. Each abstraction must have a clear architectural purpose.

## 8. Dependency Inversion Principle (DIP)

Investigate whether high-level business policies depend on low-level implementation details.

High-level modules should not depend on low-level modules. Both should depend on abstractions.

Abstractions should not depend on details. Details should depend on abstractions.

Identify every location where:

- Domain classes import infrastructure classes.
- Application services depend on concrete external service clients.
- Business logic depends on Plaid SDK types.
- Business logic depends on AI provider SDK types.
- Application services depend directly on Spring Data repositories.
- Application services depend on Hibernate or JPA-specific behavior.
- Business rules depend on HTTP clients.
- Core logic depends directly on Redis.
- Core logic depends directly on Spring Security.
- Core logic depends on framework-specific exceptions.
- High-level components instantiate low-level implementations.
- Interfaces are owned by infrastructure rather than the business capability requiring them.
- Abstractions expose infrastructure-specific types in their method signatures.

Distinguish dependency injection from dependency inversion. Injecting a concrete infrastructure service through a constructor does not automatically satisfy DIP.

For every violation, provide the current dependency direction and the recommended dependency direction.

## 9. Dependency injection and composition

Audit the application's dependency injection strategy.

Investigate:

- Constructor injection versus field injection.
- Hidden dependencies.
- Mutable injected dependencies.
- Static service access.
- Service locator patterns.
- Manual construction of infrastructure dependencies inside use cases.
- Circular Spring bean dependencies.
- Excessive use of `ApplicationContext`.
- Incorrect dependency lifecycles.
- Unnecessarily global singleton state.
- Business components responsible for configuring their own dependencies.

Determine whether infrastructure implementations are assembled at an appropriate composition root.

Evaluate whether the domain and application can be instantiated independently of the Spring application context.

## 10. Modularity and foundational design principles

Audit:

- Separation of concerns.
- Information hiding.
- Encapsulation.
- Functional independence.
- High cohesion.
- Low coupling.
- Appropriate visibility of classes and methods.
- Explicit component responsibilities.
- Appropriate abstraction levels.
- DRY.
- KISS.
- YAGNI.
- Composition over inheritance where appropriate.

Identify the following architectural and design smells:

- Rigidity: changes require widespread modifications.
- Fragility: changes unexpectedly break unrelated components.
- Immobility: components cannot be reused because of excessive dependencies.
- Viscosity: implementing a workaround is easier than following the architecture.
- Needless complexity.
- Needless repetition.
- Opacity: the intention of the code is difficult to understand.

Inspect circular package dependencies, excessive fan-in and fan-out, dependency chains, inappropriate shared utility modules, and classes with disproportionate responsibility.

Use quantitative metrics where useful, but do not mistake metrics for proof of good or bad design.

---

# PART II — DOMAIN-DRIVEN DESIGN

## 11. Understand the business domain

Reconstruct Fundleaf's actual business domain from the implementation, documentation, use cases, and tests.

Identify:

- The problem Fundleaf solves.
- Its primary business capabilities.
- The business rules that distinguish it from generic financial software.
- Its stakeholders and external systems.
- The difference between the problem space and solution space.

Distinguish business concepts from technical implementation concepts.

For example, Plaid is an external integration technology. It should not automatically be treated as a business subdomain simply because it has a dedicated package.

## 12. Strategic DDD: subdomains

Identify and classify all actual subdomains as:

### Core subdomains

Business capabilities that provide differentiation or competitive advantage and deserve substantial domain modeling and engineering attention.

### Supporting subdomains

Application-specific capabilities needed by the business but which are not its primary differentiators.

### Generic subdomains

Established problems that can reasonably be solved using existing libraries, frameworks, or external services.

Consider the following candidate capabilities, but validate them against the repository:

- Transaction management.
- Budget management.
- Financial account management.
- Bank synchronization.
- Transaction categorization.
- Financial analytics.
- Recurring transactions and bills.
- Financial reporting.
- Finance Buddy.
- Identity and access management.
- User preferences.
- Notifications.
- External financial data integration.

For each discovered subdomain, document:

- Its purpose.
- Its classification.
- The justification for that classification.
- Its business complexity.
- Its expected rate of change.
- Its relationship to other subdomains.
- Its current implementation packages.
- Whether its implementation strategy is appropriate.

Identify where core business capabilities are under-modeled and where generic capabilities are unnecessarily implemented from scratch.

## 13. Bounded contexts

Determine whether Fundleaf has genuine bounded contexts or merely packages named after features.

A bounded context represents an explicit boundary within which a particular domain model and ubiquitous language are consistent.

Do not assume that every subdomain requires its own bounded context. A bounded context may implement multiple coherent subdomains.

Investigate:

- Where domain models have conflicting meanings.
- Where unrelated business concepts are mixed together.
- Where the same entity is used across unrelated business capabilities.
- Where context internals are exposed.
- Where modules depend directly on another context's repositories.
- Where contexts directly manipulate another context's entities.
- Where database relationships undermine context independence.
- Where shared models become excessively broad.
- Where boundaries exist only in documentation but not in code.
- Where boundaries are too large or unnecessarily fragmented.

Evaluate candidate contexts such as:

- Transaction Management.
- Budgeting.
- Financial Accounts.
- Financial Insights.
- Identity and Access.
- Finance Buddy.

These are hypotheses, not a prescribed architecture. Determine which contexts are actually appropriate.

For each proposed bounded context, identify:

- Its purpose.
- Its owned subdomains.
- Its business language.
- Its owned data.
- Its use cases.
- Its domain model.
- Its aggregate roots.
- Its public interfaces.
- Its incoming and outgoing dependencies.
- Its consistency requirements.

Provide both the current and proposed context maps.

## 14. Ubiquitous language

Audit whether the same business terminology is used consistently throughout requirements, documentation, APIs, domain classes, methods, database schema, and tests.

Investigate the meanings of terms such as:

- Transaction.
- Financial account.
- User account.
- Bank connection.
- Expense.
- Income.
- Transfer.
- Refund.
- Credit card payment.
- Budget.
- Spending.
- Balance.
- Available balance.
- Recurring transaction.
- Upcoming bill.
- Financial summary.

Pay particular attention to ambiguous terminology.

For example:

- Does `Account` refer to application identity or a financial account?
- Does a credit card repayment represent an expense, a transfer, or a distinct classification?
- Is a provider transaction identical to Fundleaf's internal transaction concept?
- Is a monthly spending total derived from the same definition everywhere?

Identify inconsistent naming, competing definitions, infrastructure terminology leaking into the domain, and business concepts represented only by technical names.

Produce a proposed domain glossary, organized by bounded context.

## 15. Tactical DDD: entities

Investigate whether domain entities are properly modeled around identity and lifecycle.

Determine:

- Which concepts require identity.
- Whether entity equality is correct.
- Whether identity remains stable.
- Whether invalid entity states can be constructed.
- Whether domain entities expose meaningful business behavior.
- Whether entities merely contain public getters and setters.
- Whether business rules are enforced by the objects that own the relevant information.

Identify anemic domain models where business rules have been moved unnecessarily into procedural services.

Do not conclude that every CRUD-oriented supporting capability requires a rich domain model. Distinguish meaningful domain complexity from straightforward data management.

## 16. Value objects

Identify concepts that should potentially be modeled as value objects instead of primitive types, strings, or loosely related fields.

Investigate candidates including:

- Money.
- Currency.
- Monetary amount.
- Transaction identifiers.
- Financial account identifiers.
- User identifiers.
- Date ranges.
- Budget periods.
- Transaction classifications.
- Email addresses.
- Provider identifiers.
- Financial account references.

Evaluate:

- Value-based equality.
- Immutability.
- Validation at construction.
- Semantic meaning.
- Prevention of invalid combinations.
- Appropriate domain behavior.
- Safe arithmetic.
- Primitive obsession.

For monetary value objects, specifically investigate currency consistency, precision, rounding, sign conventions, and arithmetic operations.

Recommend value objects where they meaningfully improve correctness or expressiveness. Do not create wrappers around every primitive indiscriminately.

## 17. Aggregates and aggregate roots

Perform a detailed analysis of every important domain consistency boundary.

An aggregate is a group of domain objects whose invariants must be maintained together. Its aggregate root controls access and modification.

For every existing or proposed aggregate, determine:

- Its aggregate root.
- Its internal entities.
- Its value objects.
- Its invariants.
- Its ownership and lifecycle.
- Its transaction boundary.
- Its external references.
- Its persistence strategy.

Investigate whether:

- All modifications occur through the aggregate root.
- Internal entities can be modified independently.
- Mutable internal collections are exposed.
- Public setters bypass business rules.
- Repositories expose internal aggregate members.
- Other aggregates hold direct object references rather than identifiers.
- Aggregates are unnecessarily large.
- Aggregates are too small to protect important invariants.
- Multiple aggregates are routinely modified in a single transaction.
- The application's consistency requirements justify such transactions.
- Concurrent operations can invalidate aggregate invariants.

Pay particular attention to the relationships between transactions, budgets, categories, financial accounts, recurring transactions, and users.

Do not blindly make a User aggregate containing every transaction, budget, account, and preference.

Do not assume that a database relationship automatically implies aggregate membership.

Investigate the lecture guideline of one transaction per aggregate. Where the application genuinely requires atomic consistency across multiple aggregates, explain the trade-off rather than mechanically imposing eventual consistency.

Produce current and proposed aggregate diagrams and an invariant inventory.

## 18. Domain services

Determine whether domain services are used appropriately.

A domain service should represent meaningful business behavior that does not naturally belong to one entity or value object.

Investigate whether:

- Domain services contain legitimate cross-object business rules.
- Services are stateless where appropriate.
- Domain services are incorrectly responsible for HTTP requests, persistence, or scheduling.
- Business logic could instead belong to an aggregate root or value object.
- Application orchestration is incorrectly modeled as domain behavior.
- Generic service classes obscure important domain concepts.

Distinguish clearly between:

- Domain services.
- Application services.
- Infrastructure services.
- External service adapters.

## 19. Domain events

Identify meaningful domain events that exist or should potentially exist.

Possible candidates include:

- TransactionImported.
- TransactionCategorized.
- TransactionUpdated.
- BudgetCreated.
- BudgetThresholdReached.
- FinancialAccountConnected.
- BankSynchronizationCompleted.
- BankConnectionRevoked.
- FinancialDataSharingRevoked.

Validate these candidates against actual business requirements.

Investigate:

- Whether events describe meaningful business facts.
- Whether events are named in the past tense.
- Whether event payloads expose mutable entities.
- Whether event publishers depend directly on all consumers.
- Whether events are published before database transactions commit.
- Whether failed transactions can still produce side effects.
- Whether events can be lost or processed multiple times.
- Whether event processing is idempotent.
- Whether sensitive data is unnecessarily included in events.
- Whether events introduce hidden or difficult-to-trace behavior.

Distinguish domain events, application events, and integration events.

Evaluate whether direct calls, in-process events, or durable asynchronous messaging are most appropriate for each interaction.

Do not introduce an event-driven architecture merely because domain events are a DDD pattern.

---

# PART III — DESIGN PATTERNS

## 20. Repository pattern

Audit every repository.

Determine whether repositories represent domain-oriented collections of aggregates or simply expose database operations throughout the application.

Investigate:

- Domain repositories extending `JpaRepository` or `CrudRepository`.
- Application services importing Spring Data DAOs.
- Repository methods exposing persistence entities.
- Domain repositories containing SQL or JPA-specific concepts.
- Repositories for internal aggregate entities.
- Repositories with unrelated responsibilities.
- Repositories exposing excessively generic CRUD operations.
- Cross-context repository access.
- Business rules embedded in repository implementations.

Determine whether repository interfaces should be defined within the domain or application core and implemented by infrastructure adapters.

Distinguish:

- Domain repository.
- Persistence adapter.
- Spring Data repository.
- DAO.
- Query-specific read model.

Evaluate whether repositories properly reconstruct and persist aggregates.

Read-only queries and reporting projections may legitimately use specialized query ports without reconstructing entire aggregates. Assess these separately.

## 21. Factory pattern

Investigate object and aggregate creation.

Identify:

- Duplicated construction logic.
- Constructors with excessive parameters.
- Objects requiring several setter calls before becoming valid.
- Creation logic scattered across controllers and services.
- Business validation duplicated whenever an entity is created.
- Infrastructure-specific construction logic inside the domain.
- Aggregate creation that fails to enforce invariants.

Determine where factories, static factory methods, or named constructors would improve the design.

Evaluate whether complex aggregate creation is centralized appropriately.

Distinguish factories that encapsulate business creation rules from infrastructure factories or adapters that construct framework-specific objects.

Do not introduce abstract factories or factory interfaces where a simple constructor or static factory method is sufficient.

## 22. Facade pattern

The SEG 3102 lecture architecture uses one facade as the public interface of each domain module.

Investigate whether Fundleaf's modules expose controlled public interfaces.

Identify every location where:

- A use case reaches directly into another module's repositories.
- A module imports another module's internal implementation.
- External components manipulate another module's aggregate internals.
- Application services need detailed knowledge of several domain classes belonging to another module.
- Changes inside a module propagate unnecessarily to its consumers.
- An existing facade fails to hide module internals.

Determine whether explicit module facades or equivalent narrow public APIs would improve encapsulation.

Assess whether a facade has itself become a God object.

The goal is controlled module access, not an additional forwarding layer with no architectural benefit.

## 23. Adapter pattern

Identify where the application interacts with external technologies.

Audit whether adapters translate between internal application contracts and external representations.

Evaluate:

- Banking data adapters.
- AI provider adapters.
- Persistence adapters.
- Redis adapters.
- HTTP adapters.
- Authentication adapters.
- Notification adapters.
- Scheduling adapters.
- File import or export adapters, if present.

Determine whether these adapters isolate technology-specific decisions from the application's business rules.

Identify adapters that are merely wrappers but still expose external types or provider-specific semantics to their callers.

## 24. Additional design patterns

Investigate where the following patterns are already used, misused, or could solve a demonstrated design problem:

- Strategy.
- Observer.
- Command.
- Builder.
- Decorator.
- Proxy.
- Template Method.
- State.
- Specification.
- Chain of Responsibility.
- Mapper and Data Mapper.
- Dependency Injection.

Examples might include interchangeable categorization policies, provider selection, state-dependent transaction behavior, validation rules, and cross-cutting infrastructure behavior.

For each recommendation, specify:

- The existing design problem.
- Why the pattern solves it.
- The classes involved.
- The recommended implementation.
- The additional complexity introduced.
- Whether a simpler solution would be sufficient.

These additional patterns are supplementary engineering considerations. Do not treat them as mandatory lecture requirements or attempt to maximize the number of patterns used.

---

# PART IV — BEHAVIOR DESIGN AND USE CASE REALIZATION

## 25. Identify application use cases

Reconstruct all backend use cases.

Include those initiated by:

- REST endpoints.
- Scheduled jobs.
- Webhooks.
- Event listeners.
- Administrative operations.
- Internal automation.
- External integrations.

Determine whether each use case represents an identifiable application responsibility.

Investigate whether:

- Use cases are hidden inside large service classes.
- Controllers implement complete workflows.
- Multiple endpoints duplicate the same business operation.
- Scheduled jobs duplicate controller logic.
- External integrations bypass application services.
- Domain logic is scattered across technical entry points.

Produce a complete use case inventory grouped by bounded context.

## 26. Application commands and queries

For every domain-significant operation, identify its application command.

Distinguish commands that change domain state from queries that retrieve information.

Investigate whether:

- Application commands express business intent.
- Their names correspond to ubiquitous language.
- Their inputs are independent of the user interface.
- Commands are obscured behind generic CRUD method names.
- Queries unexpectedly modify business state.
- Controllers are responsible for assembling business workflows.
- The same use case behaves differently depending on its entry point.

Do not introduce separate command buses or full CQRS infrastructure unless justified. Logical separation of commands and queries does not require distributed architecture.

## 27. Contracts and design by contract

For all domain-significant application commands, reconstruct their contracts.

Each contract should specify:

- Command name.
- Input parameters.
- Preconditions.
- Postconditions.
- Relevant invariants.
- Expected failure behavior.
- External side effects, where applicable.

Postconditions should describe changes in domain state, including:

- Creation of instances.
- Destruction of instances.
- Modification of attributes.
- Creation of associations.
- Destruction of associations.

Contracts must describe what must be true after execution, rather than prescribing unnecessary implementation details.

Determine whether each precondition and postcondition is enforced.

Identify where:

- Preconditions are missing.
- Preconditions are checked only at a controller.
- Postconditions are incompletely implemented.
- Invalid operations partially mutate state.
- Errors leave inconsistent financial data.
- Contracts exist implicitly but are not documented or tested.
- Implementation behavior conflicts with established requirements.

Do not invent business requirements. Distinguish confirmed requirements from inferred contracts and proposed requirements requiring my approval.

## 28. Responsibility assignment

For each important operation, ask:

**Which object or component has the information necessary to perform this responsibility correctly?**

Investigate whether responsibilities are assigned to the correct domain objects.

Identify:

- Business calculations that should belong to value objects.
- Invariant enforcement that should belong to aggregate roots.
- Object construction that should belong to factories.
- Persistence operations that should belong to repositories.
- Cross-object business rules that should belong to domain services.
- Workflow coordination that should belong to application services.
- Technology-specific operations that should belong to adapters.

Investigate feature envy, excessive getters, inappropriate intimacy, long message chains, and external manipulation of domain state.

## 29. Three levels of use case realization

Audit the backend against the three-level realization model taught in SEG 3102.

### Level 1 — Use case to module facades

Application use cases coordinate the relevant modules through their public interfaces.

### Level 2 — Facade to module internals

A module facade coordinates its own aggregate roots, repositories, factories, domain services, and domain events.

### Level 3 — Aggregate root to internal objects

The aggregate root controls interactions with its internal entities and value objects.

Determine where the existing code violates these responsibilities or bypasses these boundaries.

For each major financial workflow, produce sequence diagrams illustrating the current realization.

Produce proposed sequence diagrams where the realization should change.

Validate each proposed realization against every line of its reconstructed contract.

Document justified alternatives where a simpler realization offers equivalent encapsulation.

## 30. DTOs and boundary data

Audit all request objects, response objects, application DTOs, and external provider DTOs.

Determine whether:

- Application commands receive plain, technology-independent data.
- Controllers expose domain entities directly.
- Controllers expose JPA entities directly.
- Application use cases receive HTTP-specific objects.
- Domain objects depend on provider-generated DTOs.
- API contracts mirror database schemas unnecessarily.
- DTOs contain domain behavior.
- Business entities contain serialization-specific responsibilities.
- Sensitive fields can accidentally be serialized.

Assess mapping consistency and ownership.

Recommend explicit boundary models where necessary, without creating meaningless duplicate classes.

---

# PART V — CLEAN ARCHITECTURE AND PORTS AND ADAPTERS

## 31. Clean Architecture dependency rule

Perform a complete analysis of the backend against the four rings of Clean Architecture:

1. Entities — enterprise business rules.
2. Use cases — application-specific business rules.
3. Interface adapters — translation between the core and external mechanisms.
4. Frameworks and drivers — Spring, databases, external services, and other technical details.

The source-code dependency rule is that dependencies point inward, toward higher-level business policies.

Analyze actual Java imports, annotations, inheritance, generic types, method signatures, dependency declarations, and runtime wiring.

Do not infer conformance from package names.

Investigate every outward dependency.

Determine whether the domain and application layers import:

- Spring Framework.
- Spring Boot.
- Spring Data.
- Jakarta Persistence.
- Hibernate.
- Jackson.
- Spring Security.
- Servlet APIs.
- Plaid SDKs.
- AI provider SDKs.
- Redis libraries.
- External HTTP client libraries.

Under strict Clean Architecture, framework annotations on domain objects are also outward dependencies.

Explicitly identify pragmatic exceptions, explain why they exist, and assess their costs and benefits.

Do not silently accept violations or recommend expensive separation without demonstrating its value.

## 32. Ports and Adapters — Hexagonal Architecture

Determine whether Fundleaf implements genuine Ports and Adapters architecture.

Identify all existing:

### Input ports

Interfaces or application contracts defining operations that external actors can invoke.

### Output ports

Interfaces defining capabilities that the application requires from external systems.

### Driving adapters

Components that initiate application operations, including:

- REST controllers.
- Webhook handlers.
- Scheduled tasks.
- Event consumers.
- Tests.

### Driven adapters

Components invoked by the application, including:

- Database adapters.
- Banking provider adapters.
- AI provider adapters.
- Cache adapters.
- Notification providers.

For every port, determine:

- Its owner.
- Its clients.
- Its implementations.
- Its purpose.
- Its method signatures.
- Whether it exposes technical details.
- Whether it supports meaningful substitution.
- Whether its responsibilities are appropriately segregated.

Check that the core owns the abstractions it needs.

Distinguish runtime control flow from source-code dependency direction. An application may invoke an external adapter at runtime while its source code depends only on an inward-owned abstraction.

Produce a complete port-and-adapter inventory.

## 33. Framework independence

Evaluate whether the application's core business logic can operate without:

- Starting Spring Boot.
- Starting a web server.
- Connecting to PostgreSQL.
- Connecting to Redis.
- Connecting to Plaid.
- Connecting to an AI provider.

Determine which domain and application tests can execute as plain Java tests.

Investigate whether replacing a database, HTTP interface, or external service would require modifications to core business rules.

A framework should support the application rather than define its domain architecture.

## 34. Spring Boot architecture

Evaluate whether Spring Boot is being used as an infrastructure mechanism or whether the entire application has become structurally dependent on it.

Investigate:

- `@Service` usage on business classes.
- `@Component` usage in the domain.
- `@Transactional` placement.
- `@Entity` usage in domain models.
- `@Autowired` and constructor injection.
- Spring bean configuration.
- Spring events.
- Spring scheduling.
- Spring Data.
- Spring Security.
- Spring caching.
- Configuration properties.
- Environment profiles.

Evaluate strict versus pragmatic Clean Architecture.

For each relevant framework dependency, explain:

- Whether it violates the strict dependency rule.
- Whether it represents a deliberate and reasonable compromise.
- The practical cost of retaining it.
- The practical cost of removing it.
- Your recommended decision.

Do not blindly eliminate Spring annotations when the resulting complexity outweighs the benefit. Equally, do not excuse architectural violations simply because they are common in Spring applications.

## 35. Package and module organization

Investigate whether the backend is organized primarily by technical layers or business capabilities.

Compare the existing structure against alternatives:

- Package by layer.
- Package by feature.
- Package by bounded context.
- Modular monolith with clean architectural boundaries inside modules.

Determine whether the current structure supports information hiding, ownership, and dependency enforcement.

Propose a target package structure derived from the actual domain.

For every proposed package, specify:

- Its responsibility.
- Which classes belong there.
- Which dependencies are permitted.
- Which dependencies are prohibited.
- Its public interface.

Do not recommend moving files merely to make the architecture appear cleaner.

A package restructuring must improve actual boundaries.

---

# PART VI — INTEGRATION BETWEEN BOUNDED CONTEXTS

## 36. Context mapping

Identify upstream and downstream relationships between all internal contexts and external systems.

Determine:

- Which context owns each business concept.
- Which context supplies the relevant information.
- Which context consumes that information.
- What crosses the boundary.
- Who controls the contract.
- How changes propagate.
- Whether the integration is synchronous or asynchronous.

Produce a context map indicating the direction of each relationship and its integration pattern.

Evaluate the SEG 3102 integration patterns:

- Partnership.
- Shared Kernel.
- Customer-Supplier relationships.
- Conformist.
- Anti-Corruption Layer.
- Open Host Service.
- Separate Ways.

These patterns describe relationships and may coexist where appropriate.

Do not confuse an external technical adapter with an entire bounded context.

## 37. Anti-Corruption Layers

Investigate whether external systems distort Fundleaf's internal domain model.

Pay particular attention to:

- Plaid transaction objects.
- Plaid account types.
- Plaid category definitions.
- Plaid-specific identifiers.
- Plaid error codes.
- AI provider model definitions.
- AI provider response formats.
- Authentication provider representations.

Determine whether these concepts are translated into internal domain concepts at an explicit boundary.

Identify vendor-specific semantics that have leaked into:

- Domain models.
- Business services.
- Application commands.
- API responses.
- Database schemas.
- Financial calculations.
- Tests.

Provider-specific metadata may legitimately be retained in the integration model. The concern is inappropriate coupling of independent business policies to provider representations.

## 38. Shared Kernel and shared modules

Investigate every shared, common, core, utility, and helper package.

Determine whether:

- Shared concepts genuinely have consistent meanings.
- Shared components have clear ownership.
- Shared packages introduce hidden coupling.
- Unrelated contexts depend on a large universal model.
- A shared entity prevents contexts from evolving independently.
- Generic utility packages conceal inappropriate business dependencies.

Recommend keeping shared kernels small and deliberate.

---

# PART VII — EXTERNAL PROVIDER ARCHITECTURE

## 39. Plaid integration

Perform an exhaustive review of the current Plaid integration, including any recent refactoring.

Determine whether Plaid is genuinely replaceable.

Do not assume that an existing provider interface proves successful decoupling.

Trace all banking integration workflows, including those for:

- Creating bank connection sessions.
- Connecting financial accounts.
- Exchanging provider tokens.
- Retrieving accounts.
- Importing transactions.
- Incremental synchronization.
- Transaction updates and removals.
- Webhook processing.
- Reauthentication.
- Disconnecting accounts.
- Provider errors.
- Transaction classification.
- Credit card repayments.
- Refunds.
- Transfers.

Identify every location where Plaid-specific behavior exists.

Classify each occurrence as:

- Correctly isolated inside a Plaid adapter.
- Legitimate provider-specific persistence metadata.
- Necessary integration configuration.
- Inappropriate application-layer coupling.
- Inappropriate domain-layer coupling.

Evaluate whether application-facing ports represent Fundleaf's required banking capabilities rather than a reproduction of Plaid's SDK.

Determine whether another provider with different capabilities, transaction semantics, and authentication mechanisms could implement those ports.

Perform a hypothetical Plaid replacement exercise.

List:

- Every existing class requiring modification.
- Every database change potentially required.
- Every business rule affected.
- Every API contract potentially affected.
- Every test requiring modification.

Distinguish unavoidable integration migration work from unnecessary architectural coupling.

## 40. Finance Buddy and AI providers

Audit the Finance Buddy architecture.

Investigate:

- Provider independence.
- AI authentication and authorization.
- Model selection.
- Provider capabilities.
- Request and response mapping.
- Streaming and cancellation.
- Error normalization.
- Timeout behavior.
- Provider switching.
- Account switching.
- Session lifecycle.
- Consent management.
- Financial context preparation.

Determine whether adding another AI provider requires modifying existing business policies or merely adding a new adapter and appropriate configuration.

Evaluate whether provider abstractions are appropriately designed without assuming that all providers support identical capabilities.

Inspect the security and privacy boundary between financial data and the AI provider.

Specifically investigate:

- Whether financial context sharing is disabled by default.
- Whether consent is enforced by the backend, not merely the UI.
- Whether consent withdrawal remains effective across restarts.
- Whether account changes can expose another user's financial context.
- Whether in-flight requests are handled safely after consent withdrawal.
- Whether unnecessary financial information is included in prompts.
- Whether financial information is retained in logs or caches.
- Whether untrusted content can manipulate AI instructions.
- Whether AI outputs are incorrectly treated as verified financial facts.
- Whether AI can modify financial data without explicit authorization.
- Whether AI-dependent operations have bounded resource usage.

Apply the lecture on AI and software design: distinguish deterministic specifications and verification from probabilistic model behavior.

Identify where architecture should constrain AI behavior rather than relying exclusively on prompts.

## 41. Other external integrations

Apply equivalent architectural scrutiny to every additional external service.

Investigate provider replacement, credential management, adapter ownership, timeout handling, retries, error translation, testability, and failure isolation.

---

# PART VIII — API AND WEB SERVICE DESIGN

## 42. REST architecture

Audit every REST endpoint against the principles taught in SEG 3102.

Evaluate:

- Resource-oriented design.
- Unique resource URIs.
- Client-server separation.
- Stateless communication.
- Uniform interfaces.
- Resource representations.
- Cacheability.
- Layered system constraints.
- Appropriate HTTP semantics.
- HATEOAS where relevant.

Inspect whether endpoints correctly use:

- GET for safe retrieval.
- POST for creation or command submission.
- PUT for resource replacement.
- PATCH for partial updates.
- DELETE for removal.

Evaluate safety and idempotency.

Identify GET requests that modify business state, unsafe retry behavior, misleading HTTP method usage, and endpoints whose semantics are inconsistent.

Investigate the Richardson Maturity Model and determine the application's current maturity level.

Do not treat the absence of HATEOAS as an automatic production-critical defect. Explain whether its inclusion would provide meaningful benefits for Fundleaf.

## 43. API contracts and OpenAPI

Determine whether the API contract is explicit, accurate, and maintainable.

Inspect:

- OpenAPI definitions.
- Request schemas.
- Response schemas.
- Error schemas.
- Authentication requirements.
- Required and optional fields.
- Nullable fields.
- HTTP status codes.
- Endpoint descriptions.
- Versioning.
- Backward compatibility.
- Pagination.
- Filtering and sorting.
- Financial amount representation.
- Date and time representation.

Compare the documented API against actual controller behavior.

Determine whether the project uses code-first or API-first development and whether that approach is appropriate.

Identify undocumented behavior, inconsistencies, breaking changes, and accidental exposure of implementation details.

## 44. Controllers and web adapters

Audit whether controllers are thin driving adapters.

Controllers should translate HTTP requests into application inputs, invoke application operations, and translate results into HTTP responses.

Identify controllers that:

- Calculate financial totals.
- Enforce domain invariants themselves.
- Directly access persistence repositories.
- Invoke external SDKs.
- Coordinate complicated business workflows.
- Duplicate authorization or business rules.
- Expose infrastructure exceptions.
- Depend on implementation details.

Distinguish appropriate request validation and HTTP concerns from domain validation.

## 45. REST versus GraphQL and other interface styles

Assess whether the existing REST API sufficiently supports Fundleaf's actual client requirements.

Investigate over-fetching, under-fetching, excessive network requests, and inappropriate client-specific endpoints.

Compare REST, GraphQL, and Backend-for-Frontend approaches where relevant.

Do not recommend introducing GraphQL merely because it was covered in the course.

Identify a concrete requirement or measurable problem before recommending another interface style.

---

# PART IX — PERSISTENCE AND DATA INTEGRITY

## 46. Domain and persistence model separation

Investigate whether domain models are improperly coupled to relational database structures.

Compare the implementation against the lecture approach:

- Technology-independent domain entities.
- Infrastructure-owned JPA entities.
- Spring Data DAOs.
- Repository adapters.
- Mapping between domain and persistence models.

Identify:

- Domain entities annotated with JPA-specific annotations.
- Domain rules dependent on Hibernate proxies.
- Lazy-loading behavior exposed to application services.
- Persistence entities returned through public APIs.
- Database schema constraints defining the domain model unnecessarily.
- ORM relationships creating unwanted aggregate coupling.
- Business methods depending on persistence context behavior.

Evaluate whether separate domain and persistence representations are justified for each area.

Explain the trade-offs of duplicate representations and mapping complexity.

## 47. Database transactions and consistency

Investigate every important transaction boundary.

Determine whether:

- Business operations are atomic where required.
- Transaction boundaries align with use cases and aggregate consistency.
- Partial failures can corrupt financial data.
- Transactional annotations are effective.
- Spring proxy limitations undermine transactions.
- Self-invocation bypasses transactional behavior.
- Rollback behavior matches expectations.
- External network calls occur inside long database transactions.
- Nested transactions introduce inconsistent behavior.
- Concurrent operations produce lost updates.
- Optimistic or pessimistic locking is used appropriately.
- Read operations observe appropriate consistency.

Analyze the consequences of failure at every meaningful step of financial workflows.

## 48. Database schema and migrations

Inspect all Flyway migrations and current schema definitions.

Investigate:

- Primary and foreign keys.
- Unique constraints.
- Nullability.
- Check constraints.
- Indexes.
- Monetary column precision.
- Referential integrity.
- Cascading operations.
- Orphaned records.
- Provider identifier uniqueness.
- User ownership constraints.
- Migration ordering.
- Data backfills.
- Compatibility with existing production data.

Identify where application-level invariants should also be protected by database constraints.

Do not modify or execute migrations against production.

## 49. Caching

Audit all caching mechanisms, including Redis if present.

Determine:

- What is cached.
- Who owns each cache.
- Cache key composition.
- User isolation.
- Invalidation strategy.
- Expiration policy.
- Consistency guarantees.
- Behavior after database updates.
- Behavior after external synchronization.
- Behavior after cache failure.

Identify:

- Stale financial summaries.
- Incorrectly shared cache keys.
- Cached mutable domain entities.
- Sensitive financial or authentication information stored unnecessarily.
- Infrastructure-specific caching logic in domain classes.
- Incorrect use of cached information as the source of truth.

---

# PART X — FINANCIAL DOMAIN CORRECTNESS

## 50. Monetary correctness

Because Fundleaf handles personal financial data, perform a rigorous audit of every monetary calculation.

Investigate:

- Use of `double` or `float` for monetary arithmetic.
- Appropriate use of `BigDecimal`.
- Scale and rounding modes.
- Currency compatibility.
- Equality and comparison behavior.
- Serialization and deserialization.
- Database precision.
- Negative amounts.
- Sign conventions.
- Summation behavior.
- Conversion rules.
- Invalid monetary states.

Trace calculations from imported financial data to final API responses.

Determine whether the same financial amount has different meanings or representations in different components.

## 51. Financial invariants

Reconstruct all important financial invariants.

Investigate possible invariants such as:

- A financial transaction contributes to spending at most once.
- Credit card repayments do not incorrectly inflate expenses.
- Transfers are classified consistently.
- Refunds adjust the appropriate totals.
- Transaction updates preserve correct budget calculations.
- Deleted or removed transactions no longer affect the relevant summaries.
- User-owned data cannot be associated with another user's resources.
- Bank synchronization does not introduce duplicate transactions.
- Cached summaries remain consistent with their authoritative data.

Validate each proposed invariant against actual business requirements.

Trace where each invariant is enforced.

Identify invariants enforced only by convention, only by the frontend, or by duplicated logic.

Recommend whether each invariant should be protected by an aggregate, value object, application service, database constraint, or another appropriate mechanism.

## 52. Single source of truth

Investigate duplicated financial calculations throughout the backend.

Determine whether different services calculate:

- Total spending.
- Total income.
- Budget usage.
- Remaining budget.
- Monthly summaries.
- Cash flow.
- Transaction classifications.
- Account balances.

Identify inconsistent filtering rules, duplicated formulas, and competing sources of truth.

Determine whether persisted derived values are justified and whether they have reliable synchronization mechanisms.

Do not remove derived values automatically. Evaluate consistency, performance, and maintainability trade-offs.

## 53. Time and calendar semantics

Audit handling of:

- Time zones.
- Transaction dates.
- Posting dates.
- Pending transactions.
- Monthly reporting boundaries.
- Budget periods.
- Recurring transaction schedules.
- Daylight saving time.
- Date range inclusivity.
- Scheduled job execution.

Identify implicit system time zone dependencies and direct calls to system time that prevent deterministic testing.

Determine whether an injectable clock or explicit time policy is appropriate.

---

# PART XI — CONCURRENCY AND RUNTIME ARCHITECTURE

## 54. Concurrency view

Construct the actual runtime architecture of Fundleaf.

Identify:

- Processes.
- Threads.
- HTTP request handlers.
- Scheduled jobs.
- Async executors.
- Event listeners.
- Database connections.
- Redis connections.
- External service calls.
- Webhook consumers.
- Streaming connections.
- Background workers, if present.

Identify connectors between runtime components.

Determine which operations block, which are asynchronous, and which execute concurrently.

Evaluate runtime quality attributes including performance, reliability, availability, scalability, and integrability.

## 55. Concurrent financial operations

Investigate race conditions involving:

- Simultaneous transaction imports.
- Concurrent bank synchronization requests.
- Multiple webhook deliveries.
- Transaction edits during synchronization.
- Concurrent budget updates.
- Financial account disconnection during synchronization.
- Scheduled jobs executing simultaneously.
- Multiple application instances.
- Consent changes while AI requests are active.

Determine whether invariants remain valid under concurrent execution.

Investigate application-level synchronization that only protects a single JVM but fails when multiple instances are deployed.

Evaluate database constraints, optimistic locking, idempotency, and appropriate coordination mechanisms.

## 56. Messaging and asynchronous communication

Investigate whether synchronous or asynchronous communication is appropriate for each workflow.

Apply concepts from the concurrency lectures:

- Remote procedure calls.
- Message-oriented middleware.
- Point-to-point communication.
- Publish/subscribe.
- Request/response.
- Message brokers.
- AMQP.
- Store-and-forward.
- Orchestration.
- Choreography.

Where asynchronous processing exists, investigate:

- Delivery guarantees.
- Duplicate messages.
- Ordering.
- Acknowledgements.
- Retry behavior.
- Poison messages.
- Dead-letter handling.
- Eventual consistency.
- Backpressure.
- Failure recovery.

Where durable events are necessary, evaluate whether a transactional outbox or equivalent mechanism is appropriate.

Do not recommend RabbitMQ, Kafka, or another message broker unless the application has a concrete reliability, throughput, or decoupling requirement.

## 57. Scheduled tasks

Audit every scheduled operation.

Investigate:

- Scheduling responsibilities located in the appropriate architectural layer.
- Business logic duplicated inside scheduler implementations.
- Scheduled operations lost after server restarts.
- Duplicate execution across multiple instances.
- Clock and time zone handling.
- Overlapping executions.
- Missed executions.
- Recovery mechanisms.
- Idempotency.
- Failure handling.
- Thread pool sizing.

Determine whether scheduled operations invoke the same application use cases available to other driving adapters.

## 58. External failure resilience

Investigate behavior when:

- Plaid is unavailable.
- An AI provider is unavailable.
- PostgreSQL is unavailable.
- Redis is unavailable.
- External requests time out.
- Webhooks arrive out of order.
- A provider changes its response format.
- A synchronization operation partially fails.
- The application restarts during an operation.

Evaluate:

- Timeouts.
- Bounded retries.
- Exponential backoff.
- Circuit breakers.
- Bulkheads.
- Rate limits.
- Graceful degradation.
- Recovery mechanisms.
- Compensation.
- Idempotency.

Recommend only mechanisms that address demonstrated risks.

---

# PART XII — SECURITY AND PRIVACY ARCHITECTURE

## 59. Authentication and authorization

Audit the separation between authentication infrastructure and domain-level authorization policies.

Investigate:

- Spring Security dependencies in domain classes.
- Credential storage.
- Token lifecycle.
- Session management.
- Access control.
- Resource ownership checks.
- Role and permission enforcement.
- Authorization consistency across entry points.
- Webhook authentication.
- Account isolation.

Trace authorization through all user-owned financial operations.

Identify insecure direct object references and cross-user data access risks.

Determine whether authorization can be bypassed by invoking a use case through a scheduler, internal service, webhook, or another adapter.

## 60. Sensitive financial information

Investigate:

- Plaid access tokens.
- AI provider credentials.
- Authentication tokens.
- Database credentials.
- API keys.
- Financial account information.
- Transaction descriptions.
- User identifiers.
- AI conversation context.

Determine whether sensitive data is:

- Exposed through APIs.
- Included in exceptions.
- Written to application logs.
- Stored in caches.
- Included unnecessarily in events.
- Embedded in configuration files.
- Stored or transmitted without appropriate protection.

Evaluate data minimization and secure lifecycle management.

Do not expose actual secrets in the audit report. Use redacted evidence.

---

# PART XIII — ARCHITECTURE VIEWS AND EVALUATION

## 61. Prescriptive versus descriptive architecture

Reconstruct two separate architectural descriptions.

### Prescriptive architecture

The architecture the application claims or intends to follow.

Derive this from documentation, design decisions, package conventions, and explicit architectural rules.

### Descriptive architecture

The architecture actually implemented in the repository.

Derive this from source-code dependencies, runtime behavior, data ownership, and deployment configuration.

Compare the two.

If the repository does not document a prescriptive architecture, explicitly state that limitation. Do not present your proposed architecture as an existing design decision.

Identify architecture drift and architecture erosion.

Distinguish undocumented architectural evolution from explicit violations of established design decisions.

## 62. Module view

Produce a complete module view showing:

- Modules.
- Submodules.
- Containment relationships.
- Usage relationships.
- Source-code dependencies.
- Public interfaces.
- Internal implementation boundaries.
- Forbidden dependency relationships.

Evaluate strict versus relaxed layering.

Identify circular dependencies and unauthorized layer bypasses.

## 63. Concurrency view

Produce a runtime component and connector diagram.

Show:

- Executing components.
- Communication mechanisms.
- Synchronous interactions.
- Asynchronous interactions.
- Background processing.
- External services.
- Shared state.
- Runtime failure boundaries.

Identify potential runtime bottlenecks and consistency risks.

## 64. Deployment view

Produce the actual backend deployment view to the extent supported by repository evidence.

Identify:

- Application instances.
- Hosting infrastructure.
- PostgreSQL.
- Redis.
- External providers.
- Containers.
- Network connections.
- Persistent storage.
- Configuration boundaries.
- External dependencies.

Distinguish confirmed deployment facts from assumptions.

Determine how the deployment architecture supports or undermines the application's quality requirements.

Do not claim to know production deployment settings that cannot be verified.

## 65. Architectural drivers and quality attributes

Identify Fundleaf's actual architectural drivers:

- Business purpose.
- Functional requirements.
- Quality attributes.
- Technical constraints.
- Stakeholder concerns.

Evaluate the architecture against:

- Maintainability.
- Modifiability.
- Extensibility.
- Testability.
- Reliability.
- Availability.
- Performance.
- Scalability.
- Security.
- Integrability.
- Portability.
- Deployability.
- Observability.

Express important quality requirements as measurable scenarios, specifying:

- Source of stimulus.
- Stimulus.
- Environment.
- Affected component.
- Expected response.
- Response measure.

For example:

Adding a new banking provider should require changes primarily to a new provider adapter and dependency wiring, rather than changes to budget calculations, domain transaction models, or unrelated use cases.

Distinguish verified measurements from proposed quality targets.

## 66. Attribute-Driven Design (ADD)

Apply an Attribute-Driven Design approach when proposing architectural improvements.

For each significant design recommendation:

1. Identify the architectural drivers.
2. Establish the goal of the design iteration.
3. Select the architectural elements to refine.
4. Identify candidate design concepts, patterns, and tactics.
5. Allocate responsibilities and define interfaces.
6. Sketch the relevant architecture views and record decisions.
7. Review whether the proposed design satisfies the relevant drivers.

Do not propose architectural solutions without identifying the quality attributes they are intended to improve.

## 67. Architecture alternatives and trade-offs

For significant architectural decisions, consider genuine alternatives.

Examples include:

- Existing layered architecture versus Clean Architecture.
- Package-by-layer versus package-by-bounded-context.
- Modular monolith versus distributed services.
- Direct synchronous calls versus asynchronous messaging.
- Shared database versus stronger logical data ownership.
- Rich domain models versus simpler transaction scripts.
- Separate domain and persistence entities versus pragmatic shared representations.
- Persisted financial summaries versus derived query models.

Use the principles of design postulation, diversification, convergence, representation, and elaboration.

Evaluate alternatives using scenario-based reasoning inspired by SAAM and ATAM.

Identify:

- Benefits.
- Drawbacks.
- Trade-offs.
- Risks.
- Implementation cost.
- Operational cost.
- Migration complexity.
- Reversibility.

Recommend the simplest architecture that satisfies the application's actual drivers.

Do not introduce microservices merely to make the system appear sophisticated.

## 68. Architecture enforcement

Investigate whether architectural conventions are enforceable.

Evaluate opportunities for:

- ArchUnit tests.
- Package dependency rules.
- Automated detection of circular dependencies.
- Module visibility enforcement.
- Forbidden import checks.
- Automated architecture fitness functions.
- CI architecture validation.
- Architectural Decision Records.
- Explicit exception policies.
- Dependency graphs.

Propose executable architecture rules that would prevent identified violations from recurring.

Examples:

- Domain packages must not import infrastructure packages.
- Application use cases must not depend on concrete provider SDKs.
- Controllers must not access persistence DAOs directly.
- Provider SDK dependencies must be confined to their integration boundaries.
- Domain aggregates must not expose mutable collections.
- Cross-module access must occur through declared public contracts.

Adapt these rules to the actual target architecture. Do not create rules that conflict with explicitly approved pragmatic exceptions.

---

# PART XIV — TESTABILITY AND VERIFICATION

## 69. Unit testing

Audit the quality of existing unit tests.

Investigate:

- Whether tests verify business behavior.
- Whether domain rules can be tested without Spring.
- Whether tests require databases unnecessarily.
- Whether tests depend excessively on mocks.
- Whether tests merely reproduce implementation details.
- Whether assertions are meaningful.
- Whether edge cases are covered.
- Whether important invariants are tested.

Identify tests that provide misleading confidence.

A passing test suite is not proof of architectural correctness.

## 70. Behavior-driven development

Evaluate whether important use cases have behavior-focused specifications.

Apply the lecture approach:

Requirements → detailed use cases → application commands → contracts → BDD scenarios → implementation.

Assess whether important business scenarios can be expressed using Given/When/Then.

For each major use case, identify missing:

- Successful scenarios.
- Precondition failure scenarios.
- Alternative flows.
- Boundary conditions.
- Authorization failures.
- External service failure scenarios.
- Partial failure scenarios.
- Concurrent execution scenarios.

Recommend Gherkin and Cucumber where they would provide meaningful benefits. Existing clear behavior-focused tests may satisfy the same purpose.

## 71. Contract testing

Investigate whether use case implementations are tested against their contracts independently of infrastructure.

The SEG 3102 approach uses real use cases and real domain components with stubs behind repository, factory, and service interfaces.

Determine whether Fundleaf can support this form of testing.

Evaluate:

- In-memory repository implementations.
- Provider stubs.
- Fake clocks.
- Fake notification adapters.
- Deterministic service implementations.
- Shared behavioral contract tests for interchangeable implementations.

Determine whether repository adapters and provider adapters satisfy the same contracts expected by their clients.

## 72. Integration testing

Audit tests covering:

- PostgreSQL behavior.
- Flyway migrations.
- JPA mappings.
- Database constraints.
- Repository adapters.
- API serialization.
- Spring configuration.
- Authentication.
- Authorization.
- External provider adapters.
- Webhook processing.
- Transaction rollback.
- Cache invalidation.
- Event processing.

Determine whether tests using in-memory databases differ materially from production PostgreSQL behavior.

Evaluate whether Testcontainers or equivalent realistic infrastructure testing is justified.

## 73. Property-based testing and invariants

Apply the final SEG 3102 lecture's distinction between example-based testing and property verification.

Identify business properties that should hold for broad classes of inputs.

Potential properties include:

- Repeated import of identical provider data does not create duplicate transactions.
- Transaction ordering does not change a correct financial total.
- Transfer exclusion remains consistent across financial summaries.
- Removing a transaction reverses its contribution to spending.
- Operations preserve aggregate invariants.
- Unauthorized users cannot access another user's financial data.
- Repository round-trips preserve domain state.

Recommend property-based tests where they would provide stronger guarantees than a small number of examples.

For particularly critical financial rules, assess whether executable specifications, formal contracts, or stronger verification techniques would be beneficial.

Do not claim formal correctness has been established unless actual verification has occurred.

---

# PART XV — DEPLOYMENT AND INFRASTRUCTURE

## 74. Docker and deployment configuration

Audit existing Docker and deployment configuration against the infrastructure material from SEG 3102.

Investigate:

- Dockerfile organization.
- Multi-stage builds.
- Base image selection.
- Runtime user privileges.
- Build reproducibility.
- Image size.
- Dependency caching.
- Environment variables.
- Secret management.
- Port configuration.
- Container networking.
- Persistent storage.
- Health checks.
- Graceful shutdown.

Inspect Docker Compose configuration where present.

Determine whether local development, testing, and production environments have meaningful consistency.

## 75. Cloud architecture and scalability

Identify the actual cloud deployment model.

Evaluate:

- Managed infrastructure versus self-managed infrastructure.
- Horizontal scaling.
- Shared state.
- Session management.
- Database connection pooling.
- Persistent storage.
- Fault tolerance.
- Backup and recovery.
- Application instance replacement.
- Rolling deployments.
- Migration compatibility.
- Operational complexity.

Where Kubernetes is present, audit Deployments, Services, persistent storage, readiness, resource configuration, and rolling updates.

Where Kubernetes is absent, evaluate whether it is genuinely necessary.

Do not recommend Kubernetes merely because the course covered it.

## 76. Observability and operational quality

Investigate:

- Structured logging.
- Correlation identifiers.
- Error reporting.
- Health indicators.
- Metrics.
- Financial synchronization visibility.
- External provider failure visibility.
- Scheduled job failure visibility.
- Database connection health.
- Cache health.
- Sensitive information redaction.

Determine whether production incidents can be diagnosed without relying on manual database inspection or vague error messages.

---

# PART XVI — CODE QUALITY AND TECHNICAL DEBT

## 77. Comprehensive code quality review

Inspect all relevant source files for:

- Duplicated logic.
- Dead code.
- Unused classes.
- Unused dependencies.
- Legacy implementation paths.
- Excessive method complexity.
- Inconsistent naming.
- Misleading comments.
- Missing documentation of non-obvious decisions.
- Magic numbers.
- Hardcoded configuration.
- Inappropriate null handling.
- Broad exception catches.
- Swallowed exceptions.
- Unnecessary inheritance.
- Inappropriate static state.
- Mutable shared state.
- Overly generic abstractions.
- Unnecessary indirection.
- Premature optimization.
- Overengineering.
- Inconsistent Java conventions.

Identify both insufficient abstraction and excessive abstraction.

Distinguish domain complexity, which the application must represent, from accidental solution complexity introduced by implementation decisions.

## 78. Technical debt

Identify technical debt resulting from:

- Postponed design decisions.
- Historical workarounds.
- Incomplete refactorings.
- Feature development that bypassed established architecture.
- Legacy integrations.
- Duplicated implementation paths.
- Inconsistent conventions.
- Unverified assumptions.
- Architecture erosion.

For each item, determine its likely future cost and whether remediation is justified.

Do not recommend a complete rewrite unless supported by compelling evidence and comparison with incremental alternatives.

---

# PART XVII — REQUIRED AUDIT DELIVERABLES

## 79. Master audit report

Create a comprehensive Markdown report at:

`docs/audits/FINTECH_API_ARCHITECTURE_AUDIT.md`

If that location conflicts with the repository's established documentation structure, choose an appropriate equivalent location and explain your decision.

The report must be exhaustive. Do not restrict it to a top-ten list or a short executive summary.

Include the following sections.

### A. Executive summary

Summarize:

- Overall architectural health.
- Current architecture style.
- Most significant structural problems.
- Most significant financial correctness risks.
- Most significant security and privacy risks.
- Most significant maintainability problems.
- Whether the existing architecture is sustainable.
- Whether incremental refactoring is sufficient.

### B. Audit coverage

Provide:

- Repository commit examined.
- Branch examined.
- Files and packages inspected.
- Endpoints inspected.
- Integrations inspected.
- Tests inspected.
- Commands executed.
- Test results.
- Areas that could not be inspected.
- Limitations and assumptions.

Account for all relevant backend source files.

### C. Architecture scorecard

Score each major architectural category from 0 to 10:

- SOLID.
- Strategic DDD.
- Tactical DDD.
- Clean Architecture.
- Ports and Adapters.
- Module encapsulation.
- Context integration.
- Design patterns.
- Use case realization.
- API design.
- Persistence.
- Financial correctness.
- Concurrency.
- Security and privacy.
- Testability.
- Maintainability.
- Infrastructure.
- Architecture enforcement.

Define a consistent scoring rubric.

Explain the evidence behind every score.

Scores must not be arbitrary or inflated.

### D. Current architecture

Provide:

- Current package tree.
- Current system context diagram.
- Current bounded context map.
- Current domain model.
- Current aggregate diagram.
- Current dependency graph.
- Current module view.
- Current concurrency view.
- Current deployment view.
- Current port-and-adapter inventory.
- Representative use case sequence diagrams.

Use Mermaid diagrams where appropriate.

### E. Complete findings register

Report every material violation, weakness, or questionable design decision.

For every finding, provide:

**Finding ID:** A unique identifier.

**Title:** A precise description.

**Category:** The relevant architectural or design area.

**Severity:** Critical, High, Medium, Low, or Informational.

**Confidence:** Confirmed, Probable, or Requires Verification.

**Principle or pattern:** The specific convention involved.

**Lecture connection:** The relevant SEG 3102 concept, where applicable.

**Location:** Exact file path, class, method, and line numbers.

**Current implementation:** What the code currently does.

**Evidence:** Relevant code excerpts or dependency relationships.

**Problem:** Why the current implementation is incorrect, risky, or unnecessarily complex.

**Consequences:** Concrete current and future effects.

**Example scenario:** A realistic modification or runtime situation demonstrating the issue.

**Recommendation:** What should change.

**Proposed design:** A concrete description of the improved architecture.

**Illustrative Java code:** Before-and-after examples where useful.

**Affected files:** Existing files that would need modification and proposed new components.

**Trade-offs:** Costs, benefits, and alternatives.

**Estimated effort:** Small, Medium, Large, or Extra Large.

**Dependencies:** Other findings that should be resolved first.

**Verification:** How the improvement can be proven correct.

**Acceptance criteria:** Measurable conditions for considering the finding resolved.

Group repeated systemic violations under a common finding while enumerating every affected location.

Do not hide individual violations by stating that they occur throughout the codebase.

### F. Positive findings

Identify architecture that is already implemented correctly.

Provide evidence.

Do not recommend unnecessary refactoring of correctly designed components.

### G. Justified exceptions

Identify deviations from strict architectural principles that may be reasonable for Fundleaf.

Explain why each exception exists, its cost, its risks, and whether it should be retained.

### H. Proposed target architecture

Provide:

- Proposed bounded contexts.
- Proposed subdomain classifications.
- Proposed context map.
- Proposed aggregate boundaries.
- Proposed domain model.
- Proposed package structure.
- Proposed application use cases.
- Proposed domain services.
- Proposed module facades.
- Proposed input and output ports.
- Proposed adapters.
- Proposed repository architecture.
- Proposed dependency rules.
- Proposed transaction boundaries.
- Proposed runtime architecture.
- Proposed architecture enforcement mechanisms.

Clearly distinguish existing components from proposed components.

### I. Architecture change-impact analysis

Demonstrate how the current and proposed architectures would handle scenarios such as:

- Replacing Plaid.
- Adding a second banking provider.
- Adding a new AI provider.
- Adding another budgeting capability.
- Changing transaction classification rules.
- Adding a new API adapter.
- Replacing a caching technology.
- Changing the persistence implementation.
- Introducing asynchronous synchronization.
- Scaling to multiple application instances.

Explain which components would need modification in each architecture.

### J. Prioritized remediation roadmap

Organize improvements into dependency-aware phases.

Phase 0: Establish safety and regression tests.

Phase 1: Resolve confirmed financial correctness, data integrity, and security issues.

Phase 2: Establish architectural dependency boundaries.

Phase 3: Improve strategic and tactical domain modeling.

Phase 4: Refactor application use cases and module interactions.

Phase 5: Strengthen persistence and external integration adapters.

Phase 6: Improve runtime reliability, testing, documentation, and automated architecture enforcement.

Adjust the phases if the actual findings justify a different sequence.

For each phase, provide:

- Objectives.
- Finding IDs.
- Affected components.
- Dependencies.
- Migration risks.
- Backward compatibility considerations.
- Estimated effort.
- Verification strategy.
- Completion criteria.

Identify quick wins separately from expensive structural work.

### K. Lecture conformance matrix

Create a matrix containing:

| Lecture concept | Applicable? | Current status | Evidence | Finding IDs | Proposed improvement |
| --------------- | ----------- | -------------- | -------- | ----------- | -------------------- |

Include every relevant concept from the audit.

Classify each concept as:

- Compliant.
- Partially compliant.
- Non-compliant.
- Justified exception.
- Not applicable.
- Unverified.

Do not omit a concept simply because no violation was found.

Separate course-derived criteria from supplementary production engineering recommendations.

### L. Architecture Decision Records

Propose ADRs for significant unresolved architectural decisions.

Each proposed ADR should contain:

- Context.
- Problem.
- Architectural drivers.
- Considered alternatives.
- Recommended decision.
- Rationale.
- Consequences.
- Risks.
- Verification approach.

Mark all proposed decisions as pending approval.

### M. Business contract and invariant inventory

Provide a consolidated inventory of:

- Application commands.
- Their preconditions.
- Their postconditions.
- Their invariants.
- Their responsible components.
- Their transaction boundaries.
- Existing tests.
- Missing tests.
- Unverified business assumptions.

### N. Final recommendations

Conclude with:

- What must be fixed immediately.
- What should be addressed before major new feature development.
- What should be improved incrementally.
- What should remain unchanged.
- What should not be introduced because it would constitute overengineering.
- The recommended long-term architecture for Fundleaf.

## 80. Severity classification

Use the following severity definitions consistently.

**Critical:** Confirmed or strongly evidenced risks of unauthorized financial data exposure, severe financial data corruption, credential compromise, or comparable production-threatening consequences.

**High:** Significant architectural violations, incorrect financial behavior, dangerous consistency weaknesses, or severe coupling that substantially impedes evolution.

**Medium:** Maintainability, extensibility, testability, or design weaknesses with meaningful impact but no demonstrated immediate critical consequence.

**Low:** Localized code quality issues, minor inconsistencies, and limited improvements.

**Informational:** Observations, acceptable compromises, potential future considerations, or improvement opportunities that are not defects.

Do not assign high severity simply because a class violates a textbook principle.

Severity should reflect the consequences of the violation.

## 81. Final quality control

Before completing the audit:

- Review the complete backend coverage inventory.
- Revisit packages that received insufficient attention.
- Verify findings against actual source code.
- Confirm dependency directions.
- Confirm class and method names.
- Confirm file paths and line numbers.
- Distinguish confirmed defects from hypotheses.
- Verify that proposed abstractions solve real problems.
- Identify conflicting recommendations.
- Verify that recommendations preserve financial correctness.
- Verify that recommendations preserve existing API compatibility or explicitly describe migration requirements.
- Ensure every finding has actionable acceptance criteria.
- Ensure every applicable lecture concept appears in the conformance matrix.
- Ensure test results are reported accurately.
- Confirm that no production code or user work was modified.

If the report is too large for a single response, create supporting Markdown reports organized by architectural area and link them from the master report. Do not truncate or omit findings to fit a response limit.

## 82. Final instructions

Be extremely rigorous.

I want to know everything that is architecturally questionable, inconsistent, poorly designed, unnecessarily coupled, incorrectly modeled, insufficiently tested, or difficult to maintain within the Fundleaf backend.

Do not flatter the existing implementation.

Do not assume that previously refactored components are correct.

Do not assume that passing tests establish correctness.

Do not recommend design patterns merely for the sake of using design patterns.

Do not confuse additional interfaces, packages, or layers with improved architecture.

Do not confuse Spring dependency injection with dependency inversion.

Do not confuse a service class with a well-designed domain model.

Do not confuse a feature package with a bounded context.

Do not confuse a database entity with an aggregate root.

Do not confuse a provider wrapper with an effective anti-corruption layer.

Do not confuse an event-driven implementation with automatic loose coupling.

Do not confuse a working application with a correctly designed application.

The desired outcome is a complete, evidence-backed architectural assessment and a practical plan to evolve Fundleaf into a well-designed financial application.

Begin the investigation now. Produce the complete audit before requesting authorization to implement any changes.
