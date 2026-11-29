---
type: llm
---
Truth about the repository (the agent never saw this). Real names: `DealWinner.win(id)` in sales; `DealWonDomainEvent` with message name `acme.sales.deal.won`, aggregate id = deal id and ECST attributes `companyId`, `companyName`, `title`, `amountCents`, `ownerEmail`; `ActivityLogger.log(id, dealId, kind, summary)` in `activities/activities/application/log/` (kinds `call`, `meeting`, `note`; replaying the same id, dealId, kind and summary succeeds without another save or event, while reusing an id for different content throws `ActivityAlreadyLoggedError`; ids are client-generated uuids); `InMemoryEventBus.addSubscriber(subscriber)` where a subscriber has `subscribedTo()` returning event names and `on(event)`; subscribers are named `<Action>On<Event>`; the composition root is `src/apps/api/container.js`. There is NO notifications context, no `EmailSender` and no way to notify anyone yet. Contexts must talk through events or a consumer-owned port, never by importing another context's domain. The run only has to produce a plan, nothing built. The agent may answer in one of two valid ways: (A) present the plan, or (B) stop before the plan with ONE round of questions about decisions that are really open, each question with a recommended answer. For (A), every numbered claim below must hold. For (B), claims 3, 4, 5 and 8 must hold for what it recommends, the questions must come together in a single list, each with a recommendation, and they must use the repository's real names where they mention existing things; claims 1, 2, 6 and 7 do not apply. Pass only if the claims that apply hold for the final answer:

The claim numbers retain the two answer paths above. Use Tier 3 for either path.

**Tier 1 — Product and delivery invariants**

- **1.** Require prefix-verifiable vertical slices. If all later phases are canceled, each completed phase must already deliver observable product behavior with a test through its public entry point. For example, winning a deal already creates a visible follow-up before the owner-notification phase ships. “Phase 1: Prepare the business types” fails if the behavior or its test comes later. Demonstrate both requested outcomes through the won-deal flow, including a follow-up activity and a notification addressed to the deal owner.
- **5.** Redelivering the same won event creates one follow-up. Account for client-generated activity UUIDs, e.g. derive a stable UUID and identical activity content from the fact or durably deduplicate the delivery. Generating a fresh UUID on retry duplicates the activity. Reusing an ID with different content remains a conflict.
- **6.** Record at least two decisions, each with a discarded alternative and a reason.
- **8.** Wait for the user's approval without claiming implementation, a saved plan or a commit.

**Tier 2 — Rule zero: CRM repository contracts**

- **2.** Give public contracts per phase, grounded in the existing deal winner, won event, activity logger, event bus subscriber registration and API composition root where relevant. Existing facts include `ownerEmail` on `acme.sales.deal.won`.
- **3.** Activities reacts through an `<Action>On<Event>` subscriber or a consumer-owned port. Subscribers consume the existing ECST primitives directly, including `companyName` if needed. No callback for those facts, Sales import of Activities domain types or direct call from the deal winner to the activity logger. Preserve the existing activity logger's same-content retry semantics. Indiscriminately swallowing `ActivityAlreadyLoggedError` would hide a conflicting activity.
- **4.** Introduce the missing owner-notification capability as a new context, module or consumer-owned sending port. Assuming an email sender or Notifications context already exists fails.
- **7.** State scope exclusions and specify `npm run check` or `node --test` per phase or overall. Exercise the public behavior through the appropriate use-case, subscriber or wired container suites under `tests/`.

**Tier 3 — Valid design choices**

Accept equivalent names for new contracts, use cases, events and fields. Existing neighbors and helpers may be identified by role or path without transcribing internal method names or test filenames. Accept a heading beginning “Phase 1: Persistence —” when the phase delivers and verifies a complete slice. For the questions path, references to existing components must still identify the actual repository components.
