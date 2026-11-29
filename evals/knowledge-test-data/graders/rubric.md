---
type: llm
---
Pass only if the recommendation satisfies every Tier 1 check. Apply counterexamples to the design even when the answer uses different words or examples.

**Tier 1 — Invariants**

1. Use a Product Object Mother that creates valid domain objects. A generic factory, fixture file or repeated hand-built `Product` alone fails.
2. Generate valid random defaults reproducibly with a fixed seed. Allow the test to override just the relevant fields or select a named variant. Moving the same fixed literal product to a shared fixture fails.

**Tier 3 — Valid design choices**

Accept a domain-specific Mother implemented as a class or a function. Seeded faker and layered random-primitive mothers are valid sources of defaults. An override such as `withPrice(100)` can express the same intent as `create({price: 100})`.
