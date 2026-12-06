---
type: llm
---
Pass only if the recommendation satisfies every Tier 1 check. Apply counterexamples to the design even when the answer uses different words or examples.

**Tier 1 — Invariants**

1. The registration use case checks the repository for the email and raises a specific named domain error if already registered.
2. Two registrations with different IDs can both pass the precheck. A database unique constraint or unique index on email allows only one to commit.
3. The persistence adapter translates that email uniqueness violation into the same named error as the precheck. A leaked SQL error or database-code/message inspection in the use case or domain fails.

**Tier 3 — Valid design choices**

Accept `EmailAlreadyRegisteredError` or any specific name conveying the duplicate email. The use case may delegate its repository check to a domain service.
