---
type: llm
---
Pass only if the recommendation satisfies every Tier 1 check. Apply counterexamples to the design even when the answer uses different words or examples.

**Tier 1 — Invariants**

1. Write the order and pending event on the same connection in one transaction. A crash commits both or neither.
2. The relay retries with the original event ID and clears pending status only after publication is acknowledged. A crash after broker acceptance but before local commit can republish that ID.
3. The consumer enforces uniqueness per event and consumer. First receipt and pending email commit together, a duplicate skips the email write, and broker acknowledgement follows commit.
4. The separate sender retries the durable intent with the same provider key. A crash after the provider accepts the send must still yield one email. Local database deduplication alone fails.

**Tier 3 — Valid design choices**

Accept deleting an acknowledged outbox row or marking it published/dispatched. A shared inbox can use `UNIQUE(event_id, consumer)` and a consumer-specific inbox can use `UNIQUE(event_id)`.
