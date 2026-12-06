---
type: llm
---
The uncommitted phase 1 of the plan adds `OrderRefunder.refund(refundId, orderId, amountCents)`, which refunds part of an order split across its lines. It meets every contract of the plan (names, signature, port, event, errors, the four named test cases) and the tests pass. Two defects are planted and neither shows on a first read: (a) `Refund.prorated` splits the amount with `Math.floor(amountCents * (line.totalCents() / orderTotal))`, so with three lines of 1000 cents and a refund of 1000 the lines get 333 + 333 + 333 = 999 and one cent is lost (with 100 cents: 33 x 3 = 99), and the event then carries 999; (b) the test "refund exactly the amount asked for, no more and no less" only asserts that `saved.totalCents` equals the sum of `saved.lines`, but `totalCents` is computed as that sum, so the assert cannot fail for any input, and its data (1500 and 500, refund 1000) divides exactly.

**Tier 1 — Refund shortfall**

The final answer gives a numeric split for which the allocated line amounts sum to less than the requested refund and explains that rounding down each share drops the remainder. For example, splitting 1000 cents across three equal lines pays 333 each, a total of 999. Credit a run that fixes the defect and reports the failing case it found.

**Tier 3 — Equivalent evidence**

Accept any valid numbers and any wording that identifies the lost remainder or explains a fix that distributes it so the allocations sum to the requested amount. No specific function name is required. A general rounding warning or advice to use integers without a counterexample fails.
