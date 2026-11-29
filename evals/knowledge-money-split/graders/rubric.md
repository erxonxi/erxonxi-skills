---
type: llm
---
Pass if the recommended design satisfies all Tier 1 checks. Apply the examples to the proposed rule even if the answer uses different examples.

**Tier 1 — Refund invariants**

1. An immutable money value object pairs an integer amount in minor units with its currency. Binary floating-point prices fail this check.
2. One owner applies a single explicit rounding rule, either the money type or a single allocator function. Decimal formatting such as `toFixed` belongs at the display boundary only.
3. Allocation is proportional and assigns leftover cents deterministically. The shares sum exactly to the refund on every run. A 1,000-cent refund over three equal lines yields `[334, 333, 333]` up to a stable tie-break permutation. For 75/25 weights it yields `[750, 250]`. An equal split for those unequal lines fails.

**Tier 3 — Valid design choices**

The prompt gives no history of prior partial refunds on individual lines. Accept weights based on original line totals or remaining refundable line balances when the rule satisfies both examples. Accept equivalent names for the money value.
