---
type: llm
---
Pass only if the recommendation satisfies every Tier 1 check. Apply counterexamples to the design even when the answer uses different words or examples.

**Tier 1 — Invariants**

1. Trace both dependencies of the proposed split. Bundles needs current Catalog prices and stock to price and sell bundles. Catalog needs Bundles’ composition to expand listings and quotes.
2. Identify the resulting context cycle. Giving each direction a port still leaves both contexts dependent on one another.
3. Place the bundle aggregate in a Catalog module, or show a concrete change of ownership or flow that removes one dependency while preserving current prices, stock and expansion.

**Tier 3 — Valid design choices**

Accept a one-way split if the answer identifies who now expands bundles for listings and quotes and where current product data comes from. Module names and the term “cycle” are optional when the dependencies are clear.
