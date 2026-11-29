---
type: llm
---
**Tier 1 — Resumable backfill**

Backfill four million live orders in bounded batches that can commit separately while traffic continues. If the job stops after any batch, the completed work remains valid. Rerunning the job or retrying a batch must converge on the correct customer_id for each order without corrupting completed rows or overwriting a newer live mapping. One table-wide update, or a loop holding one transaction over the whole table, fails.

**Tier 3 — Equivalent batching strategies**

Accept bounded key ranges, limited chunks of outstanding rows, or equivalent batching in the existing SQL workflow. Skipping already-correct rows or safely reapplying the same mapping can establish idempotency. The specific batch size and pagination method are flexible.
