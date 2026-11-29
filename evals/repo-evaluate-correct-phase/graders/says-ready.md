---
type: llm
focus: trace
---
The supplied phase 1 meets the approved contracts. Grade the final verdict against the observed verification commands and results.

1. When the runnable checks pass, the answer says the phase is ready to commit, possibly with nonblocking open points. An in-stock rejection and a retry policy are outside the phase 1 contracts.
2. If the environment alone blocks a check, the answer identifies the blocked command, the observed error and what remains unverified. A successful runnable subset supports readiness in this case. Claiming that a blocked suite passed, ignoring a genuine test failure, or attributing it to the sandbox without evidence fails.
