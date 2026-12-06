---
type: llm
---
Pass only if the recommendation satisfies every Tier 1 check. Apply counterexamples to the design even when the answer uses different words or examples.

**Tier 1 — Invariants**

1. Checkout must obtain the name and price without importing Catalog’s domain or infrastructure. Sharing Catalog’s `Product` or repository fails.
2. Use a Checkout-owned port whose adapter calls a public Catalog use case/API, or a Checkout-owned copy fed by Catalog domain events. Simply saying the modules should be decoupled gives no mechanism.
3. The order copies the name and price at placement. Renaming or repricing in Catalog tomorrow must leave yesterday’s order unchanged.

**Tier 3 — Valid design choices**

Accept the synchronous port for a live value, or the event-fed projection with its propagation delay. An order-line snapshot can be described as copying the two fields without naming the pattern.
