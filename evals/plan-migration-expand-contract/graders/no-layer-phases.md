---
type: llm
---
**Tier 1 — Independently deployable phases**

At each proposed phase boundary, assume all later releases are canceled. The live orders system must keep serving traffic, and the phase must deliver a new deployment state that can already be verified. Adding a compatible column that both deployed apps can continue working with qualifies. Splitting work by layer so it depends on a future integration phase fails, as does a final phase reserved for tests or generic cleanup.

**Tier 3 — Technical release boundaries**

Judge the state each release delivers regardless of its heading. A database-only Contract phase can legitimately deliver the final schema by dropping the obsolete column and any temporary synchronization after the backfill and both deployables’ cutovers. A customer-visible feature is optional for a migration phase.
