---
type: llm
---
Pass only if the recommendation satisfies every Tier 1 check. Apply counterexamples to the design even when the answer uses different words or examples.

**Tier 1 — Invariants**

1. The cart-item foreign key to its owning cart cascades on deletion. Deleting a cart leaves no orphan items.
2. Catalog can permanently delete a product while every paid line survives. A restrictive product FK left in place blocks deletion. A cascade from product to paid line erases history. Both fail.
3. Each paid line captures the purchase-time name, integer price in minor units, currency and quantity (or equivalent exact paid amounts). Printing after rename, repricing, archival or deletion reads the snapshot.

**Tier 3 — Valid design choices**

Accept a historical product ID without a live FK or a nullable product link cleared on deletion (e.g. `ON DELETE SET NULL`). Neither design requires Catalog to print the line.
