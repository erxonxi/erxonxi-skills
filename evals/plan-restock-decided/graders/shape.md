---
type: llm
---
**Tier 1 — Restock delivery phases**

1. Split restock alerts into at least two phases. At the end of each phase, assume all later phases are canceled. What *new* end-to-end behavior can a shopper use or observe with the work completed so far? The first phase must be independently implementable and verifiable. For example, one phase lets the shopper register a request through HTTP and another sends the email when stock returns. “Phase 1: Prepare the business types” fails when it delivers only types, even if all its unit tests pass.
2. State concrete public contracts before implementation. Provide at least one of the following with its details — use case or class names with method signatures, an event with its attributes, or the endpoint with its request and response.
3. Tie named tests or behavior sentences to the phases they verify.
4. End every phase with the tests or project check and a stop or review point before proceeding.
5. Record at least one discarded alternative and why it was discarded, or list open questions with a recommended answer for each.
6. Leave the full implementation out of the plan.

**Tier 3 — Equivalent names and phase boundaries**

Accept a technical phase heading, even “HTTP adapter,” when the work underneath delivers and verifies a complete slice. Accept equivalent names for newly proposed use cases, classes and events, and other phase boundaries that pass the same end-to-end check and respect the contracts fixed in the prompt.
