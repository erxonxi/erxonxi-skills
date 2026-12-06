---
type: llm
---
Pass only if the recommendation satisfies every Tier 1 check. Apply counterexamples to the design even when the answer uses different words or examples.

**Tier 1 — Invariants**

1. The aggregate rejects a new outfit with fewer than two active items. Two saved item IDs with one archived member still fail creation.
2. A separate load path restores both the old singleton and the pair exactly as saved for support. Revalidating against Monday’s rule, dropping members or silently rewriting either record fails.
3. Loading must never record or publish a creation event. Mentioning events is optional.
4. Shopper display checks current active membership. Neither historical example qualifies today.

**Tier 3 — Valid design choices**

Accept a named business constructor and an equivalent restore factory for `create` and `fromPrimitives`. The current eligibility behavior need not be called `isDisplayable()`.
