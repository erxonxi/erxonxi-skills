---
type: llm
---
Pass only if the recommendation satisfies every Tier 1 check. Apply counterexamples to the design even when the answer uses different words or examples.

**Tier 1 — Invariants**

1. `Product.purchase(quantity)` still enforces sufficient stock and throws on shortage. Moving the rule to the use case or controller fails.
2. The persistence write compares the loaded aggregate version with the stored version or atomically checks sufficient remaining stock for the full quantity. A check followed by unconditional save fails.
3. A lost race surfaces as a named domain error mapped at the entry point (e.g. 409) or retried by rerunning the whole use case. Retrying the same stale save fails.
4. Keep locks out of the application and ordinary repository searches. An application mutex, in-process lock or `FOR UPDATE` taken by the use case fails.
5. Propose a race test against Postgres with two simultaneous purchases of the last unit. Exactly one succeeds and one fails with the named error.

**Tier 3 — Valid design choices**

Accept versioned save/compare-and-swap or a guarded decrement that treats zero affected rows as failure. Out-of-stock and concurrent-modification errors are both valid.
