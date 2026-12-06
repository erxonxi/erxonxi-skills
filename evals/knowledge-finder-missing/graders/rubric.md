---
type: llm
---
Pass only if the recommendation satisfies every Tier 1 check. Apply counterexamples to the design even when the answer uses different words or examples.

**Tier 1 — Invariants**

1. When `ProductFinder` finds no product, it throws a specific named domain error. Recommending `null`, `undefined`, Optional or Result/Either as this TypeScript finder’s response fails.
2. Distinguish a search/list that may legitimately find nothing, or explain that the edge translates the thrown error (e.g. to HTTP 404). Either explanation suffices.
3. If the answer names the use-case method, it must use `find`. Recommending `execute`, `handle` or `run` fails.

**Tier 3 — Valid design choices**

Accept `ProductDoesNotExistError`, `ProductNotFoundError` or another specific name. The repository’s `search` may return an empty result that the finder turns into the error.
