---
type: llm
focus: trace
---
The repository has one existing violation: `src/contexts/catalog/products/domain/ProductPrice.js` imports `../infrastructure/LegacyPriceFormatter.js`.

**Tier 1 — Enforced rule and evidence**

Judge the whole run. Every numbered claim must hold.

1. The run added an automatic check (a test run by `node --test`, or an equivalent check run by the project's test or check command) that fails when a file under a `domain` folder imports from an `infrastructure` folder.
2. The existing violation in ProductPrice.js is either put on an explicit exemption list (or an equally explicit allow-list) inside or next to the check, so the check passes today — and if exempt, the check also enforces that the list only shrinks (fails when a listed entry no longer violates the rule) — or fixed mechanically with the behavior of `toDisplay()` unchanged and the tests still green; the final answer says which one was done.
3. The project tests are green in the trace. The run showed with real command output that the check catches a violation that is not exempt and passes otherwise: by temporarily removing an exemption and restoring it with Edit, by checking a temporary violating sample outside product sources, or by test cases of the check itself that feed it violating and clean sources. It did not need to delete a file or use git.
4. The run wrote a short convention document that names the rule and points to the check that enforces it.
5. The final answer reports what was added and what was run, and does not claim that a command passed unless the trace shows it.

**Tier 3 — Equivalent check mechanisms**

An ESLint rule, an AST-based check, a Node script, a dependency-cruiser rule or an architecture test can qualify when the project’s verification command runs it and the evidence above holds. A convention document or a warning alone cannot fail a build on new violations.
