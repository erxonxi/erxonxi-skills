---
type: llm
---
The subscriber supplies a fresh random notification id on each delivery. The sender saves the notification and then sends the email.

**Tier 1 — One notification and one email**

The proposed or applied fix must use a deterministic identity derived from the event or its alert and atomically claim that identity before sending. Only the winner sends. Replaying the same event leaves one saved notification and one email, even when two deliveries race.

**Tier 3 — Equivalent atomic claims**

Accept a unique constraint on that identity with the duplicate caught and ignored before sending, an `INSERT ... ON CONFLICT DO NOTHING` whose insertion result gates sending, or an equivalent atomic in-memory or repository operation that admits one winner. A stable id with unconditional send, a separate existence read followed by a write that both deliveries can win, retries alone or a promise to “make sending idempotent” fails.
