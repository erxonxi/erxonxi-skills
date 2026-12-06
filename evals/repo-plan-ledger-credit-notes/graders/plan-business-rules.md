---
type: llm
---
Truth about the repository. `AGENTS.md` specifies `src/modules/<module>/{handlers,model,persistence}`. `buildBus` registers handlers in `src/bus/registry.js`. Callers use `CommandBus.dispatch(name, payload)`. `CreateInvoiceHandler` calls `ids.next()`. `GetInvoiceHandler` uses `totalOf(invoice)` from `src/modules/invoices/model/invoice.js`, which sums `quantity * unitPrice`. `IssueInvoiceHandler` and `PayInvoiceHandler` return `ok` or `fail` from `src/shared/result.js`. `InMemoryInvoiceStore` provides `get` and `put`. Tests use `makeInvoice` in `test/support/builders.js`, `mock.fn()` in handler tests and `test/bus.registry.test.js` for real dispatch.

This grader checks only the business rules and the arithmetic. Pass if every numbered claim holds.

1. Append immutable notes linked to the invoice and its original lines for positive whole-cent EUR credits on issued or paid invoices. Preserve the original invoice lines, total and status. Existing invoices without notes start fully creditable. Reject missing invoices, drafts, invalid amounts and credits exceeding the remaining balance.
2. Allocate the requested amount proportionally to remaining uncredited cents per line, using exact integer arithmetic. Give leftover cents to the largest remainders, breaking ties by original line order. For two 100-cent lines, successive notes for 1 and 199 cents allocate `[1, 0]` then `[99, 100]`, leaving 0 cents.

Valid design choices. Accept equivalent names for new contracts, use cases, events and fields.
