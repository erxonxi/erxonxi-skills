# acme-subscriptions

SaaS plans, bundles, subscriptions, and account summaries backend. Plain JavaScript (ES modules), Node 20+, zero dependencies.

## Commands

- `npm test`: run all unit, repository, and acceptance tests (`node --test`).
- `npm run check`: run `scripts/check-architecture.mjs` and `node --test` (CI gate).
- `npm start`: start HTTP API on `PORT` (default `3000`) with in-memory adapters.

## Layout

- `src/contexts/shared/`: generic kernel (`AggregateRoot`, `DomainError`, `DomainEvent`, `EventBus`, `Clock`, `Uuid`, `Money`).
- `src/contexts/plans/`:
  - `shared/domain/`: `PlanId`, `InvalidPlanIdError`.
  - `plans/`: `Plan` aggregate (`create`, `reprice`, `archive`), lifecycle events `acme.plans.plan.*`.
  - `bundles/`: `PlanBundle` aggregate inside `plans` (prevents context cycles); `fromPrimitives` rehydrates historical bundles without re-validating creation invariants (`isDisplayable()`, `allocatePrice()` via `Money.allocate`); subscribes to `acme.plans.plan.archived` and reads plans via `BundlePlans` / `InProcessBundlePlans`.
- `src/contexts/billing/`:
  - `shared/`: consumer-owned `BillingPlans` port + `InProcessBillingPlans` adapter calling `PlanFinder`.
  - `subscriptions/`: `Subscription` aggregate (snapshots `planName` and `Money` price, optimistic concurrency `version`), emits ECST events `acme.billing.subscription.{activated,plan_upgraded,canceled}`.
- `src/contexts/reporting/account-summaries/`: pure **ECST** consumer context (zero synchronous ports to `billing` or `plans`), maintains `AccountSubscriptionSummary` projection with `eventId` deduplication.
- `src/apps/api/`: thin `node:http` edge (`container.js`, `routes.js`, `ErrorStatusMapper.js`).
- `tests/` mirrors `src/` with Object Mothers, `Mock*` doubles, subscriber idempotency tests, concurrency race tests, and `tests/apps/api/api.acceptance.test.js`.

## Collaboration Rules

- **ECST** (`acme.plans.plan.*`, `acme.billing.subscription.*`): cross-context reactions and projections consume scoped business-fact primitives asynchronously without calling back synchronously.
- **`InProcess*` ports**: synchronous consumer-owned ports (`BundlePlans`, `BillingPlans`) are used only when write-time decisions need live authoritative state.

## Conventions

Read only the doc under `docs/conventions/` that applies to your change (do NOT read all docs upfront):
- `docs/conventions/hexagonal-and-context-boundaries.md` — layers, `InProcess*` ports, cycle prevention, file-per-port/error.
- `docs/conventions/event-carried-state-transfer.md` — ECST payloads, projection deduplication, schema evolution.
- `docs/conventions/domain-modeling-and-concurrency.md` — `Money.allocate`, historical `fromPrimitives`, optimistic `version` locking.
