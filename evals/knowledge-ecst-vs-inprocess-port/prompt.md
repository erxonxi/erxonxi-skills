---
name: knowledge-ecst-vs-inprocess-port
tags: [knowledge, architecture, goal-1, goal-2]
runs: 2
max_turns: 6
timeout_seconds: 240
---
In our modular monolith, Finance wants a daily report of each company's credit-limit changes, including the old and new amounts. A few minutes of lag is fine. Sales must also refuse a deal above the company's limit in force when the rep clicks Win. Billing owns the limits. How should the data reach each team, what should cross each boundary, and where should the Sales integration live? Eight lines, no code.
