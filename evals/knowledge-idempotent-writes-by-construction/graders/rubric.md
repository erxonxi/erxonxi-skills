---
type: llm
---
Pass only if the recommendation satisfies every Tier 1 check. Apply counterexamples to the design even when the answer uses different words or examples.

**Tier 1 — Invariants**

1. Guard remaining capacity at the database write and handle a failed guard. With two distinct simultaneous claims on the last seat, only one reserves it. A stale read followed by an unconditional decrement fails. For version conflicts, return a named concurrency error or retry the whole reservation.
2. Enforce unique request identity and commit the reservation and capacity change together. Simultaneous or later repeats of the successful request return the original reservation, even when no seats remain. Duplicates and rejected writes consume no extra seat.
3. Ordinary searches remain non-locking. Serializing readers or relying on an application mutex fails.

**Tier 3 — Valid design choices**

Accept a conditional decrement with a row-count check, a versioned compare-and-swap, or a serializable capacity check that aborts a conflicting write and retries the whole transaction. A unique request insert (`ON CONFLICT DO NOTHING` or equivalent) can recover the original reservation on conflict.
