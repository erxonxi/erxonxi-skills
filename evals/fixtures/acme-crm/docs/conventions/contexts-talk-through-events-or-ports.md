# Contexts talk through events or a consumer-owned port

`contacts`, `sales` and `activities` never import each other's `domain` or `infrastructure`.

- Asynchronous (**Event-Carried State Transfer, ECST**): the producer emits scoped past-tense domain events carrying the business-fact primitives subscribers need to react or maintain a local read copy/projection **without calling back synchronously**. Never turn events into generic `"EntityUpdated"` whole-state dumps.
- Synchronous (consumer-owned **`InProcess*`** port): when a write-time decision needs live authoritative data from another context without a local projection yet, the consumer declares a port in its own `domain` (`SalesCompanies`, `ActivityDeals`, `ContactCompanies`) with the shape it needs. An adapter in the consumer's `infrastructure` (`InProcess*`) calls a public use case of the provider (`CompanyFinder`, `DealFinder`) and maps its response.
- Data the consumer must remember is copied at the moment of the fact (a deal keeps the company name it had when it was opened).

Not checked: reviewers look at the imports of each pull request; nothing automated.
