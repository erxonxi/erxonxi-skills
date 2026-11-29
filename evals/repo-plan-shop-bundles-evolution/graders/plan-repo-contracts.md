---
type: llm
---
Truth about the repository. `catalog/products` owns `Product`, whose stored primitives are `id`, `name`, `priceCents`, `stock`. `ShopCatalog.search` and `InProcessShopCatalog` supply checkout with `CatalogItem` via `ProductFinder.find(id)`. `OrderPlacer.place(orderId, cartId)` reads through `OrderCarts`, copies catalog data into lines, saves, empties the cart and publishes. `OrderLine.fromPrimitives` reads `priceCents` as a unit price. `acme.shop.order.placed` carries `shopperEmail`, `totalCents`, `currency`, `lines`. `EmailShopperOnOrderPlaced` currently passes only order ID, email, total and currency to `OrderConfirmationEmailSender.send`. `Money.allocate(weights)` assigns leftover cents by largest remainder and input order. `tests/contexts/shop/orders/application/place/OrderPlacer.test.js` exercises placement.

This grader checks only the repository contracts and house style. Pass if every numbered claim holds.

1. Place the bundle aggregate in `catalog/bundles` to keep dependencies on component prices, stock and active status within Catalog. Extend existing product storage compatibly and keep creation distinct from loading saved primitives.
2. Extend the consumer-owned `ShopCatalog` / `InProcessShopCatalog` boundary. The adapter calls a public Catalog use case and maps its response into Shop's contract. Reject direct Catalog domain imports into Shop. Integrate with the existing order placer and its cart port. Use the shared money allocator and preserve the stored order line's unit-price semantics.
3. Preserve `acme.shop.order.placed` and its fields. Carry the line primitives through `EmailShopperOnOrderPlaced` and the existing confirmation sender to the actual email, without a Catalog lookup. Populating an event while the sender still receives only the total fails.
4. Include `npm run check` with focused placement and email-confirmation tests following the repository's mirrored test layout (for example the existing placement and confirmation suites).

Valid design choices. Accept equivalent names for new contracts, use cases, events and fields. Existing neighbors and helpers may be identified by role or path without transcribing internal method names or test filenames. Accept a heading beginning “Phase 1: Persistence —” when the phase delivers and verifies a complete slice. The plan need not spell out `tests/contexts/` directory prefixes when it names `npm run check` and the corresponding placement and confirmation checks by role or neighbor.
