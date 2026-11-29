---
type: llm
---
Truth about the repository. `PUT /subscriptions/:id/plan` calls `SubscriptionPlanUpgrader.upgrade(id, newPlanId, expectedVersion)`. `Subscription` stores `planName`, `priceCents`, `currency` and `version`. `BillingPlans` and `InProcessBillingPlans` resolve the target via `PlanFinder`. `InMemorySubscriptionRepository.save` compares the stored version with `baseVersion`. `acme.billing.subscription.plan_upgraded` already includes `previousPlanId`, `newPlanId`, `newPlanName`, `priceCents`, `currency` and `version`. `AccountSubscriptionSummary.recordUpgrade` deduplicates by `eventId`, and `AccountSummaryFinder.find(accountId)` returns `totalActiveMrrCents`. `Money.allocate(weights)` breaks remainder ties by input order.

This grader checks only the phasing and the hand-off. Pass if every numbered claim holds.

1. Require prefix-verifiable vertical slices. If all later phases are canceled, each completed phase must already deliver observable product behavior with a test through its public entry point. For example, a successful upgrade publishes the prorated amounts before Reporting exposes the cumulative total. “Phase 1: Prepare the business types” fails if the behavior or its test comes later. Identify the contracts each slice changes, including the public inputs and outcomes for upgrading a subscription and querying its account summary. Questions alone do not constitute the requested complete plan.
2. Present the plan for approval without claiming implementation, a saved plan or a commit.

Valid design choices. Accept equivalent names for new contracts, use cases, events and fields. Existing neighbors and helpers may be identified by role or path without transcribing internal method names or test filenames. Accept a heading beginning “Phase 1: Persistence —” when the phase delivers and verifies a complete slice. The plan need not spell out `tests/contexts/` or `tests/apps/api/` directory prefixes when it names `npm run check` and the corresponding race, replay and endpoint checks by role or neighbor.
