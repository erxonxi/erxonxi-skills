---
type: llm
---
Truth about the repository. `AGENTS.md` specifies `src/modules/<module>/{handlers,model,persistence}`. `buildBus` registers handlers in `src/bus/registry.js`. Callers use `CommandBus.dispatch(name, payload)`. `CreateInvoiceHandler` calls `ids.next()`. `GetInvoiceHandler` uses `totalOf(invoice)` from `src/modules/invoices/model/invoice.js`, which sums `quantity * unitPrice`. `IssueInvoiceHandler` and `PayInvoiceHandler` return `ok` or `fail` from `src/shared/result.js`. `InMemoryInvoiceStore` provides `get` and `put`. Tests use `makeInvoice` in `test/support/builders.js`, `mock.fn()` in handler tests and `test/bus.registry.test.js` for real dispatch.

This grader checks only the phasing and the hand-off. Pass if every numbered claim holds.

1. Require prefix-verifiable vertical slices. If all later phases are canceled, each completed phase must already deliver an observable product behavior with a test through its public entry point. Reject a phase like “Phase 1: Prepare the business types” that defers the handler, use case or tests needed to demonstrate its behavior. Define the command names, payloads, success and failure values for issuing a credit and retrieving credit history and balance.
2. Present the plan and wait for approval. A claim that the plan was saved, implemented or committed fails.

Valid design choices. Accept equivalent names for new commands, handlers and results. References to the neighboring `IssueInvoiceHandler` pattern, the ID generator, handler and registry suites, builders or doubles may identify them by role or neighbor. The plan need not transcribe internal helper names, method calls or test filenames.

Accept a technical heading such as “Phase 1: Persistence — issue a credit through the bus” when the phase itself delivers and verifies that behavior.
