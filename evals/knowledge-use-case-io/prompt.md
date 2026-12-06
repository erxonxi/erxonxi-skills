---
name: knowledge-use-case-io
tags: [knowledge, architecture]
runs: 2
max_turns: 6
timeout_seconds: 240
---
An HTTP controller calls our backend’s `UserRegistrar` to register a new user. Who chooses the user id, what crosses the controller/use-case boundary in each direction, and where should the user and its value objects be built? Answer in at most eight lines, no code unless a one-line signature helps.
