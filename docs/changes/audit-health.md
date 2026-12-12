# Add status-based backend readiness

Issue or originating request: #54
Type: improvement

## Requirements

- #54 Recheck current `main` and related open PRs. Inventory checked-in health consumers and identify readiness dependencies, including optional Redis behavior. Verify the existing probe contract.

## Acceptance criteria

- AC-54 Add an inexpensive readiness check returning 503 when required dependencies are unavailable. Preserve the legacy probe response and test healthy and unavailable database paths.

## Design and implementation

Baseline d7c2ec2. Implementation and architecture review apply.

GET /api/health/ready probes PostgreSQL with SELECT 1 and returns empty 200 or 503. Redis remains optional. The release rehearsal keeps the legacy /api/health envelope and status. Removed three legacy controller exceptions.

## Verification

Java 17 ./mvnw -o --batch-mode -Dtest=ArchitectureTest,ArchitecturePolicyTest,HealthControllerTest clean test passed 30 tests, including failure redaction. Full integration runs on CI because local initdb could not allocate shared memory.

## Independent review and disposition

See PR for exact-head review and CI. Pending at submission.
