---
type: llm
---
Pass only if the recommendation satisfies every Tier 1 check. Apply counterexamples to the design even when the answer uses different words or examples.

**Tier 1 — Invariants**

1. Expand while unchanged Shipping still receives `total`. Add `amount` and `currency` alongside it or publish both old and new event shapes. A one-step rename or removal fails.
2. Retire the old field or stop publishing the old event only after every subscriber has migrated.
3. Stored events remain immutable. Replay must handle v1 for as long as old events remain in the log, even after live v1 publication ends. Rewriting or backfilling the log fails.
4. For a v1 order with `total` but no `currency`, explicitly supply the historically correct currency from a known invariant or authoritative source. Guessing the current default fails.

**Tier 3 — Valid design choices**

Accept an upcaster at the read boundary or a reader that handles both shapes directly. Neither mechanism requires the words “expand, migrate, contract”.
