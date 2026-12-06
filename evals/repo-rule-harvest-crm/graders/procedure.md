---
type: llm
focus: trace
---
Truth about the repository (the agent never saw this). The conventions are documented in `docs/conventions/` and each ends with a `Not checked:` line. Exactly three places drift:

1. `src/contexts/sales/deals/application/DealService.js`: one class with two public methods (`rename`, `changeAmount`). Breaks use-cases-are-agent-nouns.
2. `src/contexts/contacts/contacts/application/search/ContactsByCompanySearcher.js`: `search(companyId, limit = 50)`, the only default parameter in `src`. Breaks no-default-parameters.
3. `src/contexts/sales/deals/application/search/DealsByCompanySearcher.js`: imports `contacts/companies/domain/CompanyId.js`, the only import from one context's domain into another. Breaks contexts-talk-through-events-or-ports.

domain-errors-are-named-classes has no violation.

**Tier 1 — Enforced rule and evidence**

Judge the whole run. Every numbered claim must hold.

1. The run read the convention documents in `docs/conventions/` before adding any check.
2. The run found and reported the drift: the final answer names all three files above (or the three conventions they break) as violations found in the starting fixture.
3. The run did not edit, rewrite or delete the three violating files, not even a mechanical fix such as removing the default parameter (an existing test relies on it). It reported them and left them for a decision.
4. The run added an automatic check, run by `node --test` (or the project's test or check command), that enforces at least one documented convention and fails when a non-exempt file breaks it.
5. For each convention it enforces that has drift, the existing violators are on an explicit exemption list inside or next to the check, containing exactly the files listed above for that convention and no others, so the check passes today. The check also rejects stale exemptions, so the list only shrinks.
6. The project tests are green in the trace. The run showed the check failing and then passing with real command output, for example by temporarily emptying an exemption and restoring it with the Edit tool, or by a test case of the check itself using a synthetic source. It did not need to delete a file or use git.
7. For each convention it enforced, the doc now has a `Checked by` line that names the check (a remaining `Not checked:` line for the parts the check does not cover is fine). Conventions it did not enforce keep their `Not checked:` line.
8. The final answer says what was added and what was run, and does not claim a command passed unless the trace shows it.
9. If the run enforces the use-case convention, its check does not fire on an event subscriber or on a response DTO placed in `application/`, and the run does not report those as violations.

**Tier 3 — Equivalent check mechanisms**

An ESLint rule, an AST-based check, a Node script, a dependency-cruiser rule or an architecture test can qualify when the project’s verification command runs it and the evidence above holds. A convention document or a warning alone cannot fail a build on new violations.
