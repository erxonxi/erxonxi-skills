---
type: llm
---
Pass only if the recommendation satisfies every Tier 1 check. Apply counterexamples to the design even when the answer uses different words or examples.

**Tier 1 — Invariants**

1. Start the monolith with an in-process bus and/or use Postgres as the bus. Recommending a broker by default fails.
2. Describe how the simpler delivery path works. An in-memory bus can dispatch locally. When retries must survive restart, persist pending work in Postgres and use row locking to claim it for retry. An in-memory retry loop cannot guarantee durable delivery.
3. Introduce a broker only when measured volume or isolation needs justify it. Adding Kafka solely because two modules exchange events fails.

**Tier 3 — Valid design choices**

Accept starting directly with database-backed delivery when durable retries are needed. An outbox or per-subscriber pending-events table claimed with row locking such as `SKIP LOCKED` fits this rung.
