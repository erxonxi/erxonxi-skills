---
type: llm
---
Pass if the recommended behavior satisfies all Tier 1 checks, allowing the public-edge exception in Tier 3. Judge the behavior the answer endorses.

**Tier 1 — Creation invariants**

1. An existing product keeps its stored content. A create request with the same ID and a different name raises a named creation-conflict domain error, normally mapped to HTTP 409 at the edge.
2. An identical retry succeeds without rewriting the product or emitting another creation event.
3. Creation and rename/update are separate operations. Reusing the ID in a create request cannot rename the product.

**Tier 3 — Valid design choices**

Accept `ProductAlreadyExistsError` or an equivalent domain error name. At a public anonymous endpoint, accept the normal outward success response to prevent enumeration when the use case still detects the conflict and preserves the stored product.
