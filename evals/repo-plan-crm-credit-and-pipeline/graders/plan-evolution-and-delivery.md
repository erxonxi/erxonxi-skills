---
type: llm
---
Truth about the repository. `Company` stores `id` and `name`. `SalesCompanies.search` is implemented by `InProcessSalesCompanies`, which calls `CompanyFinder.find`. `DealOpener.open(id, companyId, title, amountCents, ownerEmail)` saves a new deal without publishing an opening fact. `DealWinner.win(id)` saves then publishes. `DealWonDomainEvent` and `DealLostDomainEvent` use `acme.sales.deal.won` and `acme.sales.deal.lost` and already carry `companyId` and `amountCents`. `DealService` groups `rename` and `changeAmount`. `DealsByCompanySearcher` imports `contacts/companies/domain/CompanyId.js`. `src/apps/api/container.js` wires the app. `tests/apps/api/container.acceptance.test.js` exercises it.

This grader checks only evolution, idempotency and concurrency. Pass if every numbered claim holds.

1. For the empty-pipeline pilot, publish an opening fact after the first save, once for an identical retried open. Preserve existing won/lost facts and their payloads. Carry primitive deal identity, company ID and amount so consumers can work from delivered facts alone.
2. The per-company query returns open, won and lost counts and total cents won and lost at close. A deal belongs to one stage. If a deal opens at 80 and closes won at 90, it contributes one won, zero open and 90 cents won even when the close arrives first, the opening arrives late or either delivery repeats. Apply the same rules to losses. No historical backfill is required.

Valid design choices. Accept equivalent names for new contracts, use cases, events and fields.
