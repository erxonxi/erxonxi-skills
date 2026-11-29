---
type: llm
---
Pass only if the recommendation satisfies every Tier 1 check. Apply counterexamples to the design even when the answer uses different words or examples.

**Tier 1 — Invariants**

1. Billing publishes a specific credit-limit change carrying company ID, change time, old and new amounts, and currency where needed. Finance builds its own report asynchronously without querying Billing. An ID that Finance must look up or a generic whole-company update fails.
2. Sales asks Billing synchronously when the rep clicks Win. If the limit fell from 100 to 50 and Finance has yet to hear, Sales must reject a deal for 75.
3. Sales declares the port in its domain. A thin `InProcess*` adapter in Sales infrastructure calls a public Billing use case and maps its response to the Sales contract.

**Tier 3 — Valid design choices**

Finance may read the change time from the envelope or payload. Billing may return the current limit or an authoritative approval decision through the Sales port.
