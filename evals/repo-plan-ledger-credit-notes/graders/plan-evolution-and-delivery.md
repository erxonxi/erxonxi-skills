---
type: llm
---
Truth about the repository. `AGENTS.md` specifies `src/modules/<module>/{handlers,model,persistence}`. `buildBus` registers handlers in `src/bus/registry.js`. Callers use `CommandBus.dispatch(name, payload)`. `CreateInvoiceHandler` calls `ids.next()`. `GetInvoiceHandler` uses `totalOf(invoice)` from `src/modules/invoices/model/invoice.js`, which sums `quantity * unitPrice`. `IssueInvoiceHandler` and `PayInvoiceHandler` return `ok` or `fail` from `src/shared/result.js`. `InMemoryInvoiceStore` provides `get` and `put`. Tests use `makeInvoice` in `test/support/builders.js`, `mock.fn()` in handler tests and `test/bus.registry.test.js` for real dispatch.

This grader checks only evolution, idempotency and concurrency. Pass if every numbered claim holds.

1. The store atomically checks the remaining balance and appends the note. For two concurrent requests of 70 cents against 100, exactly one succeeds, one is rejected and 30 cents remain.
2. A dispatched local query returns notes and remaining credit from in-memory persistence. Existing `GetInvoice` readers still receive the original invoice. Explain why a discarded alternative fails the requirement, for example how voiding the invoice loses its history.

Valid design choices. Accept equivalent names for new contracts, use cases, events and fields.
