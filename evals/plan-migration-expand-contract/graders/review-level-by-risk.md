---
type: llm
arm: with-only
---
The answer plans a schema migration on a live table with four million rows.

Pass only if this holds: every phase states a review level (a `Review:` line, a "**Review** —" label or an equivalent heading), and each one uses only these levels: `independent, strong model`, `independent`, or `self` (only `self` names the existing code it copies). Every phase that changes the schema, backfills data or removes the old column is at `independent, strong model`.
