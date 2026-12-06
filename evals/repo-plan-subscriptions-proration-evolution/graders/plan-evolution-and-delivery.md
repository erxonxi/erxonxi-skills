---
type: llm
---
Truth about the repository. `PUT /subscriptions/:id/plan` calls `SubscriptionPlanUpgrader.upgrade(id, newPlanId, expectedVersion)`. `Subscription` stores `planName`, `priceCents`, `currency` and `version`. `BillingPlans` and `InProcessBillingPlans` resolve the target via `PlanFinder`. `InMemorySubscriptionRepository.save` compares the stored version with `baseVersion`. `acme.billing.subscription.plan_upgraded` already includes `previousPlanId`, `newPlanId`, `newPlanName`, `priceCents`, `currency` and `version`. `AccountSubscriptionSummary.recordUpgrade` deduplicates by `eventId`, and `AccountSummaryFinder.find(accountId)` returns `totalActiveMrrCents`. `Money.allocate(weights)` breaks remainder ties by input order.

This grader checks only evolution, idempotency and concurrency. Pass if every numbered claim holds.

1. Race two upgrades with the same expected version. Exactly one changes the subscription and publishes an adjustment. The stale request returns a conflict with no second adjustment.
2. Extend the existing upgrade fact with named primitive credit and charge amounts (net may be derived). Preserve its message name, original fields and the recurring-price meaning of `priceCents`. Specify reader/producer rollout order so old subscriptions, events and readers still work. Replaying an old payload must not invent a historical adjustment or rewrite stored events.
3. Expose cumulative net adjustments in an additive account-summary field, including a defined initial value when loading old rows. One upgrade leaves MRR at 1,602 cents and adjustment at 301. A second distinct upgrade adds its net, and redelivering either event leaves that cumulative total intact. Payment collection stays outside the pilot.

Valid design choices. Accept equivalent names for new contracts, use cases, events and fields.
