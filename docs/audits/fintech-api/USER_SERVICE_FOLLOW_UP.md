# UserService follow-up

| Issue | Status and scope |
| --- | --- |
| Upload takes a Spring multipart input and returns an HTTP envelope | Addressed by the upload boundary refactor. |
| Upload orchestration knows the Cloudinary implementation and its result type | Addressed by ProfileImageStorage. CloudinaryService implements the contract. Architecture and Cloudinary unit checks passed. PostgreSQL integration remains unverified. |
| Use cases directly invoke Spring Data repositories | Open. Review per operation and preserve locking, ownership and atomic deletion. |
| Password change depends on Spring Security's PasswordEncoder | Open. Consider a scoped password hashing and verification port. |
| Profile attachment, cleanup jobs and cache invalidation expose operational details | Open. Review atomic cleanup intent and after-commit semantics before extracting ports. |
| Account deletion, profile images, password changes and income-related work share one service | Open cohesion concern. Extract by use case when the boundaries are understood. |
| Income collaborators and upload validation need a responsibility review | Open. A concrete collaborator can be appropriate if it expresses application policy. Review actual contracts before introducing interfaces. |
| Spring transaction annotations, HTTP errors and wire DTOs remain in legacy use cases | Open outside the upload input and result refactor. Preserve status codes, envelopes and transaction guarantees during migration. |
| Bank connection cleanup already uses a public application contract | Preserve the existing module boundary. |
