---
type: llm
---
Truth about the repository. `catalog/products` owns `Product`, whose stored primitives are `id`, `name`, `priceCents`, `stock`. `ShopCatalog.search` and `InProcessShopCatalog` supply checkout with `CatalogItem` via `ProductFinder.find(id)`. `OrderPlacer.place(orderId, cartId)` reads through `OrderCarts`, copies catalog data into lines, saves, empties the cart and publishes. `OrderLine.fromPrimitives` reads `priceCents` as a unit price. `acme.shop.order.placed` carries `shopperEmail`, `totalCents`, `currency`, `lines`. `EmailShopperOnOrderPlaced` currently passes only order ID, email, total and currency to `OrderConfirmationEmailSender.send`. `Money.allocate(weights)` assigns leftover cents by largest remainder and input order. `tests/contexts/shop/orders/application/place/OrderPlacer.test.js` exercises placement.

This grader checks only the phasing and the hand-off. Pass if every numbered claim holds.

1. Require prefix-verifiable vertical slices. If all later phases are canceled, each completed phase must already deliver observable product behavior with a test through its public entry point. For example, staff can list and reopen a fixed bundle through Catalog before shoppers can buy it. “Phase 1: Prepare the business types” fails if the behavior or its test comes later. Define the contracts for the new deactivation and bundle behaviors, showing where shoppers add bundles, place the order and see receipt details.
2. Explain a placement or consistency decision and a discarded alternative. Present the plan for approval without claiming implementation, a saved plan or a commit.

Valid design choices. Accept equivalent names for new contracts, use cases, events and fields. Existing neighbors and helpers may be identified by role or path without transcribing internal method names or test filenames. Accept a heading beginning “Phase 1: Persistence —” when the phase delivers and verifies a complete slice. The plan need not spell out `tests/contexts/` directory prefixes when it names `npm run check` and the corresponding placement and confirmation checks by role or neighbor.
