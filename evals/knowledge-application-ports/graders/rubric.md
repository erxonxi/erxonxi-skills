---
type: llm
---
Pass only if the recommendation satisfies every Tier 1 check. Apply counterexamples to the design even when the answer uses different words or examples.

**Tier 1 — Invariants**

1. Reject the lookup port in `application/find-sponsored/`. Declare `OrganizationProjects` in the consuming domain and implement it in infrastructure. Moving it to a different application file still fails.
2. The issue response DTO contains only plain data. Reject `renew` and any equivalent method or callback closing over repositories or a unit of work, even if optional.
3. Give renewal an explicit entry through a dedicated use case or domain port. Returning a callable under another property name fails.

**Tier 3 — Valid design choices**

Accept a primitive response or a plain data DTO, for example one carrying an ID for a later renewal request. The renewal operation and lookup adapter can use different role-specific names.
