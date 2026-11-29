---
name: knowledge-from-primitives-invariant-evolution
tags: [knowledge, domain-modeling, goal-1, goal-2]
runs: 2
max_turns: 6
timeout_seconds: 240
---
Starting Monday a new outfit must contain at least two active items. Postgres already holds one-item outfits and two-item outfits whose second item has since been archived. Support must still be able to open each outfit exactly as saved, while shoppers may see it only if it qualifies today. How would you model creating, loading and displaying an outfit? Eight lines, no code.
