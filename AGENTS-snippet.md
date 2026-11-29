# Engineering style

Apply these rules in any language. An intentional convention of the project always wins (accidental drift does not): before creating something, look for a similar case in the repository and copy its shape. These rules decide only when there is no precedent.

## Core

- **Structure by business**: `context/module/{domain,application,infrastructure}`. The module is named after the aggregate, in plural. One folder per use case.
- **Dependencies point inward**: `infrastructure → application → domain`. The domain imports no framework, ORM, HTTP or driver. Never import the `domain` or the `infrastructure` of another context: collaborate through events or through your own port in `domain/`, adapted to a public use case of the other by a thin `InProcess*` adapter. Use cases never call other use cases.
- **Use case**: a class with a single public method named after the action (`find`, `register`; never `run` or `execute`), agent name (`UserRegistrar`, `ProductFinder`, `ProductsSearcher`). Ports live in `domain/` and arrive via constructor. Primitives in, primitives or a pure data DTO out. Never `Manager`, `Helper`, `Util`, `Impl` or an `I` prefix.
- **Thin entry points**: parse, call a use case, serialize, translate errors. No business logic.
- **Behavior first**: every business rule in the request becomes a test sentence, implemented in this change or asked about before coding.
- **Ids**: the client generates them. Creating with an id that already exists never overwrites.
- **Protected domain**: value objects that validate on construction. Aggregates with a private constructor, `create()` that records the event, `fromPrimitives()` and `toPrimitives()`. No setters: business verbs. Each rule in a single place, as deep inside as possible.
- **Events**: fact in past tense (`UserRegisteredDomainEvent`, `acme.<context>.<aggregate>.<fact>`), primitives only, recorded in the aggregate and published by the use case after saving. Subscribers `<Action>On<Event>`, idempotent.
- **Errors**: one named class per business condition. No generic errors, codes or `null` as failure. Translated to protocol only at the edge.
- **Repositories**: one port per aggregate. `save`, `search` (may not find), `matching(criteria)`. `find` throws and lives in a finder. Adapter with the technology as prefix (`PostgresUserRepository`).
- **Tests**: unit per use case with real domain and substituted ports. Integration per adapter against the real technology. A few acceptance tests, one per user goal, not one per endpoint. Data always with Object Mothers. Names as behavior sentences. Each behavior is tested once, at the lowest possible level. Do not mock what you do not own or domain objects.
- **Code**: business names in English and without abbreviations, guard clauses and early return, no boolean flags or default parameters, tell don't ask, immutable and closed by default, composition over inheritance, comments only for the why.
- **Simplicity**: nothing that is not used today. No interface, factory, pattern, cache, broker or layer without a real, current need. Do not unify identical code that represents different concepts.
- **Automate the rules**: what a linter, an architecture test or a hook can check is not left in prose.

## How to work

- Read only the documentation relevant to the task.
- Non-trivial tasks: delegate the exploration to cheaper subagents, then propose a plan in vertical slices with their public contracts (use case signatures, events, test cases, schema, interface texts) and wait for approval. Save it with its state (checkboxes) so any session can resume it.
- Implement one phase at a time, yourself or through a subagent with a brief that carries the contracts verbatim and the files it owns. End each phase by running the project's verification command (types, lint, tests) and stop for review.
- Before presenting a change: compare it with the approved contracts, get an independent review (diff and contracts, not your conclusion), show before/after evidence and list what was not checked.
- Do not commit or push unless asked: propose messages in Conventional Commits format.
- Refactor and behavior change go separately. Tests are not changed to make a refactor pass.
- If a correction reveals a convention, turn it into a check (type, lint rule, architecture test) with an exemption list for old code that only shrinks. A short doc only when no check can be exact. Never edit a check or its exemptions to make a change pass.

## What to build and in what order

- A plan is a hypothesis: an outcome, a signal with a threshold, a time budget and what happens if it is missed, written before building.
- Start with the smallest version that tests the riskiest assumption: one user, one job, one path, end to end, deployed and measured. Cut scope, never quality.
- Tickets are vertical slices one person finishes and a human reviews in one sitting, with observable checks and a production signal. No days, points or hours on them, and no "backend" or "QA" tickets.
- Record only hard dependencies, and first try to remove them with a contract agreed up front, a flag or a reorder. Order in waves: what unblocks, then what teaches, then what costs most to delay. Parallelize only disjoint work, up to review capacity.
- Done is in production with its signal visible. Then read the data and double down, adjust or remove.
- Use the team's ticket tool as it is: no new fields, states, labels or meetings.

## Skills with the detail

`erxonxi-architecture` · `erxonxi-domain-modeling` · `erxonxi-testing` · `erxonxi-clean-code` · `erxonxi-infrastructure` · `erxonxi-frontend` · `erxonxi-workflow` · `erxonxi-plan` · `erxonxi-implement-phase` · `erxonxi-evaluate` · `erxonxi-rule` · `erxonxi-roadmap`
