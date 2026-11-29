---
type: llm
---
**Tier 1 — Compatibility across both writers**

Account for independent releases of both the shop API and back-office app. Before either stops writing or reading customer_name, writes from *both* must already maintain customer_id, directly or through synchronization, and the old shape must remain current for any remaining old reader. For each mixed-version rollout step, the plan must explain how a write through either app remains usable. Gate removal of customer_name on verifying that neither app still reads or writes it.

**Tier 3 — Synchronization mechanisms**

Accept staged application dual writes, database synchronization, or an equivalent compatibility mechanism. Either app may move first if its release can stand while the other app stays on its previous version.
