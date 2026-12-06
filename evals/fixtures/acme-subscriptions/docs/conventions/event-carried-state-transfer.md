# Event-Carried State Transfer (ECST)

## Rules

1. **Scoped business facts, not generic `"Updated"` dumps**:
   - Domain events are past-tense business facts named `<company>.<context>.<aggregate>.<fact>` (`acme.plans.plan.archived`, `acme.billing.subscription.activated`, `acme.billing.subscription.plan_upgraded`, `acme.billing.subscription.canceled`).
   - Each event carries `eventId`, `occurredOn`, `aggregateId`, and the scoped primitives subscribers need to react or maintain a local projection without synchronous callbacks.
2. **Pure ECST consumers vs synchronous `InProcess*` ports**:
   - `reporting/account-summaries` is a pure ECST consumer: it holds zero synchronous ports back to `billing` or `plans` and builds `AccountSubscriptionSummary` solely from `acme.billing.subscription.*` events.
   - Synchronous `InProcess*` ports (`BillingPlans`, `BundlePlans`) are reserved for write-time commands (`SubscriptionActivator`, `SubscriptionPlanUpgrader`, `PlanBundleCreator`) that need authoritative live plan state.
3. **At-least-once delivery & idempotency**:
   - Subscribers (`<Context>/<Module>/infrastructure/<Action>On<Event>.js`) parse event primitives and delegate to a use case.
   - Projections deduplicate by `eventId` (`processedEventIds`) so redelivered events produce no duplicate updates or writes.
4. **Schema evolution**:
   - Evolve event attributes via expand, migrate, contract: add new attributes alongside existing ones, update readers/upcasters first, never rewrite historical events.
