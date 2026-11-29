---
type: llm
---
Truth about the repository. `PUT /subscriptions/:id/plan` calls `SubscriptionPlanUpgrader.upgrade(id, newPlanId, expectedVersion)`. `Subscription` stores `planName`, `priceCents`, `currency` and `version`. `BillingPlans` and `InProcessBillingPlans` resolve the target via `PlanFinder`. `InMemorySubscriptionRepository.save` compares the stored version with `baseVersion`. `acme.billing.subscription.plan_upgraded` already includes `previousPlanId`, `newPlanId`, `newPlanName`, `priceCents`, `currency` and `version`. `AccountSubscriptionSummary.recordUpgrade` deduplicates by `eventId`, and `AccountSummaryFinder.find(accountId)` returns `totalActiveMrrCents`. `Money.allocate(weights)` breaks remainder ties by input order.

This grader checks only the repository contracts and house style. Pass if every numbered claim holds.

1. Extend `PUT /subscriptions/:id/plan` and the existing upgrade use case. Read the target through the billing-owned `BillingPlans` / `InProcessBillingPlans` boundary to the public plan finder. Use the shared money allocator with elapsed then remaining weights.
2. Retain `expectedVersion` and the in-memory subscription repository's comparison with the base version at write time. Map `SubscriptionConcurrentModificationError` to HTTP 409. A pre-save version check alone leaves a race.
3. Extend `acme.billing.subscription.plan_upgraded` and the existing upgrade subscriber in `reporting/account-summaries`. Update the local `AccountSubscriptionSummary` from event-carried primitives alone, deduplicated by `eventId`, and expose it through the account summary finder. A synchronous Billing or Plans callback fails.
4. Include `npm run check` with focused repository race, subscriber replay and public endpoint tests following the repository's mirrored test layout.

Valid design choices. Accept equivalent names for new contracts, use cases, events and fields. Existing neighbors and helpers may be identified by role or path without transcribing internal method names or test filenames. Accept a heading beginning “Phase 1: Persistence —” when the phase delivers and verifies a complete slice. The plan need not spell out `tests/contexts/` or `tests/apps/api/` directory prefixes when it names `npm run check` and the corresponding race, replay and endpoint checks by role or neighbor.
