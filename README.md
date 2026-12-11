# forjar-skills

[![skills.sh](https://skills.sh/b/forjar-dev/skills)](https://skills.sh/forjar-dev/skills)

Language-agnostic engineering skills for coding agents: architecture, domain modeling, naming, testing, infrastructure, frontend, how to decide, delegate and evaluate work with an agent, and how to decide what to build and in what order.

They follow the [Agent Skills](https://skills.sh) format and work with Claude Code, Codex, Cursor and any agent the `skills` CLI supports.

These skills are part of [Forjar](https://forjar.dev/en/?ref=github), where your agents work and you approve every change with its proof in front of you. Not usable yet: the waitlist is open.

## Install

All skills:

```bash
npx skills add forjar-dev/skills
```

A single skill, for a given agent:

```bash
npx skills add forjar-dev/skills --skill forjar-testing -a claude-code
```

### As a Claude plugin

In Claude Code:

```bash
/plugin install forjar-skills --marketplace forjar-dev/skills
```

In the Claude app, go to Customize → Plugins → Add → Add marketplace, enter `forjar-dev/skills`, then install the `forjar-skills` plugin.

## Skills

| Skill | Covers |
|---|---|
| `forjar-architecture` | Bounded contexts, modules, domain/application/infrastructure layers, use cases, entry points, composition root, collaboration between contexts |
| `forjar-domain-modeling` | Aggregates, value objects, domain events, domain errors, repositories, criteria, read models |
| `forjar-testing` | Test levels, use case tests with mocked ports, Object Mothers, test doubles, naming, TDD |
| `forjar-clean-code` | Naming, functions, classes, smells and refactorings, design patterns, simple design |
| `forjar-infrastructure` | Adapters, event bus, retries and dead letters, transactions, outbox and inbox, caching, projections, schema |
| `forjar-frontend` | How much architecture a client needs, components, state, UI tests, CSS architecture, accessibility |
| `forjar-workflow` | Product and architecture decisions, questions before planning, verification, agent memory, specs and scaffolding |
| `forjar-plan` | Research and approved plans with decisions, vertical phases, public contracts, review levels and resumable state |
| `forjar-implement-phase` | Implement an approved phase, verify its contracts and record the outcome and next step |
| `forjar-evaluate` | Review of completed changes against their contracts, independence from the author's context, before/after evidence and gaps in verification |
| `forjar-rule` | Turning a convention into a check that fails in seconds: the lowest mechanism that covers it completely and precisely, an exemption list for old code that only shrinks, seen failing then passing, a short doc for the why. Also harvests the conventions a repository already follows |
| `forjar-roadmap` | Lean and agile planning without bureaucracy, for any ticket tool: bets with a hypothesis, MVP cut, vertical slices, dependencies, waves of parallel work, instrumentation, iterating on data |

Every skill starts from the same rule: the project's existing convention wins. A skill only decides when the project has no precedent.

The skills define engineering criteria. The project or harness decides how to delegate, review and deliver work. If publication permissions are unspecified, ask before publishing.

## Also in this repo

- [PHILOSOPHY.md](PHILOSOPHY.md): the reasoning behind the skills, the default choices and what is deliberately avoided. Spanish version: [FILOSOFIA.md](FILOSOFIA.md).
- [AGENTS-snippet.md](AGENTS-snippet.md): a short always-on version to paste into a global `AGENTS.md` or `CLAUDE.md`.
- [evals/](evals/README.md): the cases I use to check that each skill fires when it should. No published numbers yet: this is my judgment, so argue with it. An open benchmark comes next.

## License

[MIT](LICENSE)

Much of the architecture and code side of this I learned from [Codely](https://github.com/CodelyTV). Thank you.
