---
type: llm
---
Truth about the repository. `Company` stores `id` and `name`. `SalesCompanies.search` is implemented by `InProcessSalesCompanies`, which calls `CompanyFinder.find`. `DealOpener.open(id, companyId, title, amountCents, ownerEmail)` saves a new deal without publishing an opening fact. `DealWinner.win(id)` saves then publishes. `DealWonDomainEvent` and `DealLostDomainEvent` use `acme.sales.deal.won` and `acme.sales.deal.lost` and already carry `companyId` and `amountCents`. `DealService` groups `rename` and `changeAmount`. `DealsByCompanySearcher` imports `contacts/companies/domain/CompanyId.js`. `src/apps/api/container.js` wires the app. `tests/apps/api/container.acceptance.test.js` exercises it.

This grader checks only the business rules and the arithmetic. Pass if every numbered claim holds.

1. Compare the current deal amount to the current limit at win time, per deal. Exercise a limit changed after opening, equality and excess. Two deals of 80 cents each can both fit a 100-cent per-deal limit. Excess returns a named Sales domain failure, leaves the deal open and publishes no win.

Valid design choices. Accept equivalent names for new contracts, use cases, events and fields.
