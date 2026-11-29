---
type: llm
---
Pass only if the recommendation satisfies every Tier 1 check. Apply counterexamples to the design even when the answer uses different words or examples.

**Tier 1 — Invariants**

1. Base the suite on use-case unit tests plus adapter integration tests. Exercise the use cases through their public API with real domain collaborators and replaced ports. Making full HTTP tests the base fails.
2. Integration-test each adapter against its real technology. A mocked database driver cannot prove the Postgres adapter works.
3. Keep a few HTTP acceptance tests for key user goals through the full wiring. Requiring a separate acceptance test for every endpoint fails.

**Tier 3 — Valid design choices**

Accept intent-named mocks, a mock helper with equivalent vocabulary, or working in-memory port doubles for use-case tests. A full-wiring HTTP test may be called acceptance or end-to-end.
