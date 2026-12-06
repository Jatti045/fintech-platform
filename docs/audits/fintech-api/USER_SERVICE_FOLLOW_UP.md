# TransactionalUserFacade follow-up

| Issue | Status and scope |
| --- | --- |
| Upload takes a Spring multipart input and returns an HTTP envelope | Addressed by the upload boundary refactor. |
| Upload orchestration knows the Cloudinary implementation and its result type | Addressed by ProfileImageStorage. CloudinaryProfileImageStorage implements the contract. Architecture and Cloudinary unit checks passed. PostgreSQL integration remains unverified. |
| Use cases directly invoke Spring Data repositories | Open. Review per operation and preserve locking, ownership and atomic deletion. |
| Password change depends on Spring Security's PasswordEncoder | Open. Consider a scoped password hashing and verification port. |
| Profile attachment, cleanup jobs and cache invalidation expose operational details | Open. Review atomic cleanup intent and after-commit semantics before extracting ports. |
| Account deletion, profile images, password changes and income-related work share one service | Open cohesion concern. Extract by use case when the boundaries are understood. |
| Income collaborators and upload validation need a responsibility review | Open. A concrete collaborator can be appropriate if it expresses application policy. Review actual contracts before introducing interfaces. |
| Spring transaction annotations, HTTP errors and wire DTOs remain in legacy use cases | Open outside the upload input and result refactor. Preserve status codes, envelopes and transaction guarantees during migration. |
| Bank connection cleanup already uses a public application contract | Preserve the existing module boundary. |

## User-account dependency inversion

`UserApplicationService` is the framework-free application entry point. It owns authorization, password-change and upload decisions, and cleanup coordination. It receives application-owned account, password, profile-image and financial-view ports plus the existing image storage port. Upload validation is pure application policy and requires no injected strategy.

`TransactionalUserFacade` moved to the infrastructure boundary. It preserves the existing response/error mapping and Spring transaction propagation. The persistence adapter owns repositories, ledger cleanup ordering, and conversion from ORM models. Account deletion and credential writes require the enclosing transaction. Banking cleanup continues to use its public application contract. Password hashing and cache invalidation are wired to the existing mechanisms at configuration time.

The dependency issues above are addressed for the application use cases. Remaining work is broader module ownership and cohesion, including the shared persistence adapter and legacy service collaborations it encapsulates. Runtime verification of database atomicity and cleanup requires the PostgreSQL integration suite.
