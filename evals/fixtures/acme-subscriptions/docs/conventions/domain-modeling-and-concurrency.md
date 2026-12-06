# Domain Modeling and Concurrency

## Rules

1. **`Money` value object (single rounding owner)**:
   - Store monetary amounts as integer minor units (`cents`) paired with an ISO currency code (`"EUR"`, `"USD"`), never floating-point numbers.
   - `Money.allocate(weights)` is the single rounding owner for pro-rata splits (e.g., `PlanBundle.allocatePrice()`): distributes remainder cents deterministically so allocated parts always sum exactly to `this.cents`.
2. **Historical rehydration vs creation invariants**:
   - `PlanBundle.create(...)` enforces `>= 2` distinct active plans.
   - `PlanBundle.fromPrimitives(...)` rehydrates stored bundles **without** re-validating creation invariants so bundles remain loadable after included plans are archived; `bundle.isDisplayable()` answers whether `>= 2` included plans are currently active.
3. **Point-in-time snapshots**:
   - `Subscription` snapshots `planName` and `Money` price at activation and upgrade time so later `Plan` repricing does not retroactively mutate existing subscriptions.
4. **Optimistic concurrency & idempotency**:
   - `Subscription` tracks `version` and `baseVersion`. `SubscriptionPlanUpgrader` checks `expectedVersion`, and `InMemorySubscriptionRepository.save` enforces `stored.version === subscription.baseVersion`, throwing `SubscriptionConcurrentModificationError` (mapped to HTTP `409`).
   - `PlanCreator`, `PlanBundleCreator`, and `SubscriptionActivator` are idempotent on identical content and throw `*AlreadyExistsError` (`409`) on conflicting content.
   - `PlanArchiver` and `SubscriptionCanceler` are idempotent when already in the target terminal state.
