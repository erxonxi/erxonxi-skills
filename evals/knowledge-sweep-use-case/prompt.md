---
name: knowledge-sweep-use-case
tags: [knowledge, architecture, goal-1, goal-2]
runs: 2
max_turns: 6
timeout_seconds: 240
---
Design question, no code to read. We have a per-item use case `ExecutionReleaser.release(id)` that runs inside a unit of work and publishes domain events. Now we need a periodic sweep every five minutes that finds up to 100 eligible executions and releases each one in its own isolated transaction with a `try/catch` so one failure does not stop the batch. Should we create a `HeldExecutionsSweepReleaser` use case in `application/` that injects `Pick<ExecutionReleaser, 'release'>`? Eight lines, no code.
