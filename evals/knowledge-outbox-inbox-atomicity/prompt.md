---
name: knowledge-outbox-inbox-atomicity
tags: [knowledge, infrastructure, goal-1, goal-2]
runs: 2
max_turns: 6
timeout_seconds: 240
---
An order in Postgres must trigger one confirmation email. Processes can die immediately after saving the order, after the broker accepts a message, or after the mail provider accepts a send. The broker can deliver twice. Its consumer must record each confirmation in Postgres for a separate mail worker. The provider accepts a request key for retries. How would you design the writes, handoffs and retries so that a committed order gets its email exactly once? Eight lines, no code.
