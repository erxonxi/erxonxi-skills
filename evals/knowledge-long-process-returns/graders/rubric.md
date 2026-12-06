---
type: llm
---
Pass only if the recommendation satisfies every Tier 1 check. Apply counterexamples to the design even when the answer uses different words or examples.

**Tier 1 — Invariants**

1. One aggregate owns the return’s state, so support reads its status in one place. A failed refund leaves a recorded state support can act on.
2. Each step is a use case started by a person or an event subscriber. Event-driven steps are idempotent. Redelivery must not refund or restock twice.
3. Undo through named business actions on the aggregate, such as rejecting or cancelling a return. A technical rollback spanning contexts fails.
4. A scheduled job finds returns still awaiting receipt at the 30-day deadline and cancels them. In-memory timers alone lose deadlines on restart.
5. Reject a saga/process-manager class, orchestrator service or workflow engine as the default for this flow.

**Tier 3 — Valid design choices**

Accept equivalent state and transition names, and human-triggered or event-triggered steps appropriate to the action. A scheduled scan can be called a cron job or a deadline sweep.
