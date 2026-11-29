---
type: llm
---
Pass only if the recommendation satisfies every Tier 1 check. Apply counterexamples to the design even when the answer uses different words or examples.

**Tier 1 — Invariants**

1. Reject an `application/` sweep use case that injects or calls `ExecutionReleaser`. Hiding the use-case dependency behind `Pick<ExecutionReleaser, 'release'>` still fails.
2. A scheduled entry point in `app/` or `infrastructure/` queries a searcher for up to 100 eligible executions every five minutes and calls `ExecutionReleaser.release(id)` for each result.
3. Keep the unit of work, event publication and error boundary per item. If the second release fails, the first stays committed and the third is attempted. A batch transaction or catch around the whole loop fails.

**Tier 3 — Valid design choices**

Accept a cron handler or a scheduled worker as the entry point. Continuing with the next ID after a failed release expresses the per-item boundary without spelling `try/catch`.
