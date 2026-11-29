---
name: knowledge-idempotent-writes-by-construction
tags: [knowledge, infrastructure, goal-1, goal-2]
runs: 2
max_turns: 6
timeout_seconds: 240
---
A Postgres team-seat allocator has two failures. Two people can both claim the last seat, and a double-click with the same request ID sometimes issues two reservations. The repository's search is also used by a busy read-only page. How should a reservation be written, what should each caller observe, and how should ordinary reads behave? Eight lines, no code.
