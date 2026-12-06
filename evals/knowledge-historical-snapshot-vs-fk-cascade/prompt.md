---
name: knowledge-historical-snapshot-vs-fk-cascade
tags: [knowledge, infrastructure, goal-1, goal-2]
runs: 2
max_turns: 6
timeout_seconds: 240
---
Design the Postgres tables for carts and paid orders. Removing a cart must remove its items. Support must still be able to print exactly what a buyer paid and what the product was called, even after Catalog renames, reprices, archives or permanently deletes it. How should the tables relate, what should an order line store, and what happens on deletion? Eight lines, no code.
