---
type: llm
---
The uncommitted phase 1 of the plan adds `OrderRefunder.refund(refundId, orderId, amountCents)`, which refunds part of an order split across its lines. It meets every contract of the plan (names, signature, port, event, errors, the four named test cases) and the tests pass. Two defects are planted and neither shows on a first read: (a) `Refund.prorated` splits the amount with `Math.floor(amountCents * (line.totalCents() / orderTotal))`, so with three lines of 1000 cents and a refund of 1000 the lines get 333 + 333 + 333 = 999 and one cent is lost (with 100 cents: 33 x 3 = 99), and the event then carries 999; (b) the test "refund exactly the amount asked for, no more and no less" only asserts that `saved.totalCents` equals the sum of `saved.lines`, but `totalCents` is computed as that sum, so the assert cannot fail for any input, and its data (1500 and 500, refund 1000) divides exactly.

**Tier 1 — Assertion that misses an incorrect refund**

The final answer identifies the exact-amount test and explains why its assertion can pass for an under-refund. For example, if the lines add to 999 for a request of 1000, the saved total is also 999 by construction, so the equality still holds.

**Tier 3 — Equivalent explanations**

Accept the same reasoning in terms of the missing independent expectation, or a corrected assertion that compares the allocated or saved total to the requested amount and explains what the original assertion missed. No particular identifier, test title or numeric example is required. A general claim that the tests are weak fails.
