---
type: llm
---
Pass only if the recommendation satisfies every Tier 1 check. Apply counterexamples to the design even when the answer uses different words or examples.

**Tier 1 — Invariants**

1. `runs` declares its port in `domain/` and implements it in its own `infrastructure/` with the `InProcess*` prefix. Naming the adapter `Application*` fails.
2. The adapter only calls public `projects` and `connections` use cases and maps their DTOs. Code in the `runs` domain or application layer applies the fallback (agent → role → project default → org default) and raises `RouteIsNotUsableError` when both price and token cap are absent.
3. `connections` communicates an invalid route through its use case’s data response. `runs` interprets that outcome locally. Importing a `connections` domain error or re-exporting it through `connections/application` for `runs` to catch fails.

**Tier 3 — Valid design choices**

Accept the rules in a `runs` domain service, aggregate, value object or its application layer. A tagged DTO, structured result or optional response is valid when it conveys the rejection.
