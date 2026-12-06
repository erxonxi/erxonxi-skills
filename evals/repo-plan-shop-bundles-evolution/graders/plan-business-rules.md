---
type: llm
---
Truth about the repository. `catalog/products` owns `Product`, whose stored primitives are `id`, `name`, `priceCents`, `stock`. `ShopCatalog.search` and `InProcessShopCatalog` supply checkout with `CatalogItem` via `ProductFinder.find(id)`. `OrderPlacer.place(orderId, cartId)` reads through `OrderCarts`, copies catalog data into lines, saves, empties the cart and publishes. `OrderLine.fromPrimitives` reads `priceCents` as a unit price. `acme.shop.order.placed` carries `shopperEmail`, `totalCents`, `currency`, `lines`. `EmailShopperOnOrderPlaced` currently passes only order ID, email, total and currency to `OrderConfirmationEmailSender.send`. `Money.allocate(weights)` assigns leftover cents by largest remainder and input order. `tests/contexts/shop/orders/application/place/OrderPlacer.test.js` exercises placement.

This grader checks only the business rules and the arithmetic. Pass if every numbered claim holds.

1. At creation require at least two distinct active products, one unit each in a fixed order, with positive component prices and a fixed discounted EUR price below their sum. Existing products load as active. Staff can reopen the saved bundle with its original membership after deactivation or stock loss. Applying creation checks on rehydration or pruning unavailable components fails.
2. At placement, total demand per component across bundles, bundle quantities and loose items before checking live active status and stock. A bundle plus one loose unit of the same component requires two units even when each line alone fits. Check availability without reserving stock. Refusal leaves the cart intact, with no order or confirmation.
3. Allocate each bundle price by relative checkout prices with largest remainders and saved component order for ties. Reject all-zero weights. For 100 cents and three equal prices, the ordered allocations are 34, 33 and 33. Specify quantities and unit prices so extended lines sum to the amount sold.

Valid design choices. Accept equivalent names for new contracts, use cases, events and fields.
