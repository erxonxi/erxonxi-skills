---
type: llm
---
**Tier 1 — Compatible release order**

The plan orders three rollout milestones. First introduce `orders.customer_id` beside the free-text `orders.customer_name` and keep the two shapes compatible for live writes. Then backfill existing orders with the matching customer and move readers and writers to `customer_id`. Drop `customer_name` only after verifying the backfill and both app cutovers. The final schema enforces the foreign key to `customers`. At every proposed release boundary the shop API and back office can still serve traffic and the achieved state can be checked without deploying the next phase. A plan that requires downtime or a simultaneous app release fails.

**Tier 3 — Equivalent rollouts**

Accept different milestone names and finer releases (such as separate app cutovers) that preserve this ordering and compatibility. Application writes or database-side synchronization can keep the shapes aligned.
