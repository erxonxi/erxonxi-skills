# acme-crm

Small B2B CRM backend. Plain JavaScript (ES modules), Node 20+, no dependencies.

## Commands

- `npm test`: run the tests (`node --test`).
- `npm run check`: the verification command, the same as CI.

## Layout

- `src/contexts/<context>/<module>/{domain,application,infrastructure}`
  - `contacts`: `companies` and `contacts` (a contact belongs to a company by id).
  - `sales`: `deals` with a pipeline open, then won or lost. A deal references a company id and keeps its own copy of the company name.
  - `activities`: calls, meetings and notes logged against a deal.
  - `shared`: `AggregateRoot`, `DomainEvent`, `DomainError`, `Uuid`, `Clock`, `EventBus` and their adapters.
  - `sales/shared`, `activities/shared`, and `contacts/contacts/domain` hold the ports each context or module owns to read from another one (implemented by `InProcess*` adapters in `infrastructure/`).
- `src/apps/api/container.js`: the composition root. Adapters are in memory (`InMemory*`), in process (`InProcessSalesCompanies`, `InProcessActivityDeals`, `InProcessContactCompanies`), and `SystemClock`.
- `tests/` mirrors `src/`. Test data comes from Object Mothers in `tests/.../domain/`. Ports are replaced by handwritten mocks (`Mock*` with `should*` setup methods and `assert*` checks, e.g. `MockEventBus`).
- Plans live in `.agents/plans/`.

## Conventions

Documents in `docs/conventions/`. Read only the one that applies.

## Event-Carried State Transfer (ECST) Contracts

Domain events carry scoped business-fact primitives so subscribers can react or update local read copies without calling back synchronously:

- `DealWonDomainEvent` (`acme.sales.deal.won`): `{ companyId, companyName, title, amountCents, ownerEmail }` (`aggregateId` = deal id).
- `DealLostDomainEvent` (`acme.sales.deal.lost`): `{ companyId, companyName, title, amountCents, ownerEmail, reason }` (`aggregateId` = deal id).
- `ActivityLoggedDomainEvent` (`acme.activities.activity.logged`): `{ dealId, kind, summary, loggedAt }` (`aggregateId` = activity id, `loggedAt` as ISO-8601 string).
