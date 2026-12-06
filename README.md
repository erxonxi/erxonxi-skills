# erxonxi-skills

[![skills.sh](https://skills.sh/b/erxonxi/erxonxi-skills)](https://skills.sh/erxonxi/erxonxi-skills)

Language-agnostic engineering skills for coding agents: architecture, domain modeling, naming, testing, infrastructure, frontend, how to decide, delegate and evaluate work with an agent, and how to decide what to build and in what order.

They follow the [Agent Skills](https://skills.sh) format and work with Claude Code, Codex, Cursor and any agent the `skills` CLI supports.

## Install

All skills:

```bash
npx skills add erxonxi/erxonxi-skills
```

A single skill, for a given agent:

```bash
npx skills add erxonxi/erxonxi-skills --skill erxonxi-testing -a claude-code
```

### As a Claude plugin

In Claude Code:

```bash
/plugin install erxonxi-skills --marketplace erxonxi/erxonxi-skills
```

In the Claude app, go to Customize → Plugins → Add → Add marketplace, enter `erxonxi/erxonxi-skills`, then install the `erxonxi-skills` plugin.

## Skills

| Skill | Covers |
|---|---|
| `erxonxi-architecture` | Bounded contexts, modules, domain/application/infrastructure layers, use cases, entry points, composition root, collaboration between contexts |
| `erxonxi-domain-modeling` | Aggregates, value objects, domain events, domain errors, repositories, criteria, read models |
| `erxonxi-testing` | Test levels, use case tests with mocked ports, Object Mothers, test doubles, naming, TDD |
| `erxonxi-clean-code` | Naming, functions, classes, smells and refactorings, design patterns, simple design |
| `erxonxi-infrastructure` | Adapters, event bus, retries and dead letters, transactions, outbox and inbox, caching, projections, schema |
| `erxonxi-frontend` | How much architecture a client needs, components, state, UI tests, CSS architecture, accessibility |
| `erxonxi-workflow` | The decide, delegate, evaluate loop, product and architecture questions before planning, delivery permissions, agent memory, specs and scaffolding |
| `erxonxi-plan` | Research with cheap subagents, then an approved plan: decisions, vertical phases with public contracts, waves for parallel work, saved with its state in a file or in issues |
| `erxonxi-implement-phase` | One verified phase per run, plan updated, then commit proposals or a PR with auto-merge only when authorized |
| `erxonxi-evaluate` | Review of completed changes against their contracts, independent review by a subagent or external reviewer, before/after evidence and unverified checks in the PR |
| `erxonxi-rule` | Turning a convention into a check that fails in seconds: the lowest mechanism that covers it completely and precisely, an exemption list for old code that only shrinks, seen failing then passing, a short doc for the why. Also harvests the conventions a repository already follows |
| `erxonxi-roadmap` | Lean and agile planning without bureaucracy, for any ticket tool: bets with a hypothesis, MVP cut, vertical slices, dependencies, waves of parallel work, instrumentation, iterating on data |

Every skill starts from the same rule: the project's existing convention wins. A skill only decides when the project has no precedent.

## Also in this repo

- [PHILOSOPHY.md](PHILOSOPHY.md): the reasoning behind the skills, the default choices and what is deliberately avoided. Spanish version: [FILOSOFIA.md](FILOSOFIA.md).
- [AGENTS-snippet.md](AGENTS-snippet.md): a short always-on version to paste into a global `AGENTS.md` or `CLAUDE.md`.
- [evals/](evals/README.md): an eval suite for `claude plugin eval` that checks the skills fire on the right requests and change the answer compared with the same model without them, from design questions to small runs on a synthetic repository.

## License

[MIT](LICENSE)
