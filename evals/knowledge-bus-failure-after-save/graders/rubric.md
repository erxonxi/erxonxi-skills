---
type: llm
---
Pass only if the recommendation satisfies every Tier 1 check. Apply counterexamples to the design even when the answer uses different words or examples.

**Tier 1 — Invariants**

1. Once the deal is saved as won, the API succeeds even if the email subscriber throws. Its error must not propagate to the publisher.
2. If email cannot be lost, persist the notification intent in the same transaction as the deal and deliver it later with retries. A crash between separate commits can lose the email.
3. Repeated delivery of the same `DealWon` must produce at most one notification. Blindly rerunning `DealWinner` or retrying the send without deduplication fails.
4. Start with the monolith’s bus or database. A broker or external queue is only a later option if simpler delivery is insufficient.

**Tier 3 — Valid design choices**

Subscriber-level error isolation or asynchronous delivery can protect the API. A transactional outbox or pending-email row can preserve the intent. Stable event IDs or equivalent notification keys can deduplicate retries.
