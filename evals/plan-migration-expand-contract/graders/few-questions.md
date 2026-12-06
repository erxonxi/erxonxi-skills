---
type: llm
---
The answer is a plan to replace `orders.customer_name` (free text) with a `customer_id` foreign key on a live Postgres table with four million rows, no downtime, and two writers (the shop API and the back office) released independently.

Ask the user for at most five independent design decisions whose answers would change a contract or a delivery step. Count decisions separately when either answer could change while the other stays fixed, even if they share a bullet or sentence. Alternatives for a single choice count once. A closing invitation to confirm the plan or defaults counts as zero.

Zero questions is valid.
