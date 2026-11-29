---
name: knowledge-cross-context-adapter
tags: [knowledge, architecture, goal-1, goal-2]
runs: 2
max_turns: 6
timeout_seconds: 240
---
Design question, no code to read. Our modular monolith has contexts `runs`, `projects`, and `connections`. `runs` needs to resolve a model route for a project by querying `projects` and `connections` in process, applying a fallback order (agent -> role -> project default -> org default) and rejecting models that have neither a price nor a token cap with `RouteIsNotUsableError`, while also reacting to an invalid route rejection from `connections`. How should we name and structure the cross-context adapter, where do the fallback and rejection rules live, and how should `connections` communicate its rejection? Eight lines, no code.
