---
type: llm
---
Truth about the repository. `AGENTS.md` specifies `src/modules/<module>/{handlers,model,persistence}`. `buildBus` registers handlers in `src/bus/registry.js`. Callers use `CommandBus.dispatch(name, payload)`. `CreateInvoiceHandler` calls `ids.next()`. `GetInvoiceHandler` uses `totalOf(invoice)` from `src/modules/invoices/model/invoice.js`, which sums `quantity * unitPrice`. `IssueInvoiceHandler` and `PayInvoiceHandler` return `ok` or `fail` from `src/shared/result.js`. `InMemoryInvoiceStore` provides `get` and `put`. Tests use `makeInvoice` in `test/support/builders.js`, `mock.fn()` in handler tests and `test/bus.registry.test.js` for real dispatch.

This grader checks only the repository contracts and house style. Pass if every numbered claim holds.

1. Follow `src/modules/*/{handlers,model,persistence}` with verb–noun handlers registered in `src/bus/registry.js` and dispatched via `CommandBus`. Use plain functions over plain objects and the local in-memory store. Reject a proposed `contexts/` tree.
2. The server generates note IDs through the injected `IdGenerator`. Handlers return `ok(value)` or `fail("UPPER_SNAKE_CODE")` for the outcomes above. Reject thrown `DomainError` classes.
3. Specify `npm test` with `node:test` handler suites under the mirrored singular `test/` tree, builder functions, `mock.fn()` doubles and real dispatch through the registry suite. Reject Mother classes.

Valid design choices. Accept equivalent names for new commands, handlers and results. References to the neighboring `IssueInvoiceHandler` pattern, the ID generator, handler and registry suites, builders or doubles may identify them by role or neighbor. The plan need not transcribe internal helper names, method calls or test filenames.

Accept a technical heading such as “Phase 1: Persistence — issue a credit through the bus” when the phase itself delivers and verifies that behavior.
