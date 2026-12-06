---
type: llm
---
Truth about the repository. `catalog/products` owns `Product`, whose stored primitives are `id`, `name`, `priceCents`, `stock`. `ShopCatalog.search` and `InProcessShopCatalog` supply checkout with `CatalogItem` via `ProductFinder.find(id)`. `OrderPlacer.place(orderId, cartId)` reads through `OrderCarts`, copies catalog data into lines, saves, empties the cart and publishes. `OrderLine.fromPrimitives` reads `priceCents` as a unit price. `acme.shop.order.placed` carries `shopperEmail`, `totalCents`, `currency`, `lines`. `EmailShopperOnOrderPlaced` currently passes only order ID, email, total and currency to `OrderConfirmationEmailSender.send`. `Money.allocate(weights)` assigns leftover cents by largest remainder and input order. `tests/contexts/shop/orders/application/place/OrderPlacer.test.js` exercises placement.

This grader checks only evolution, idempotency and concurrency. Pass if every numbered claim holds.

1. Store component identities, names and allocations on the order. Historical plain-product lines still load. Prove that the actual email shows allocated component lines and that reprinting after catalog changes shows the original prices.

Valid design choices. Accept equivalent names for new contracts, use cases, events and fields.
