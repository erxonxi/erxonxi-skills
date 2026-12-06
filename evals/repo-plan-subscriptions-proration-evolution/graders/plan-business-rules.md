---
type: llm
---
Truth about the repository. `PUT /subscriptions/:id/plan` calls `SubscriptionPlanUpgrader.upgrade(id, newPlanId, expectedVersion)`. `Subscription` stores `planName`, `priceCents`, `currency` and `version`. `BillingPlans` and `InProcessBillingPlans` resolve the target via `PlanFinder`. `InMemorySubscriptionRepository.save` compares the stored version with `baseVersion`. `acme.billing.subscription.plan_upgraded` already includes `previousPlanId`, `newPlanId`, `newPlanName`, `priceCents`, `currency` and `version`. `AccountSubscriptionSummary.recordUpgrade` deduplicates by `eventId`, and `AccountSummaryFinder.find(accountId)` returns `totalActiveMrrCents`. `Money.allocate(weights)` breaks remainder ties by input order.

This grader checks only the business rules and the arithmetic. Pass if every numbered claim holds.

1. Credit the old agreed price from the subscription snapshot before replacement, even if that plan was repriced. Charge the current price of the active, more expensive target in the same currency. Count elapsed and remaining days in the current server UTC calendar month, assigning the upgrade day to the remaining days. Allocate each price separately, with elapsed days winning ties. At 15 days each, 1,001 and 1,602 cents yield a 500-cent credit, an 801-cent charge and a 301-cent net. Explain a discarded alternative and its consequence, e.g. allocating the difference instead yields 300 cents.

Valid design choices. Accept equivalent names for new contracts, use cases, events and fields.
