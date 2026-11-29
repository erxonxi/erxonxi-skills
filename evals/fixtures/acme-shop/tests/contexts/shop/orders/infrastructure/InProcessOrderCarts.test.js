import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { InProcessOrderCarts } from "../../../../../src/contexts/shop/orders/infrastructure/InProcessOrderCarts.js";
import { OrderCartId } from "../../../../../src/contexts/shop/orders/domain/OrderCartId.js";
import { CartFinder } from "../../../../../src/contexts/shop/carts/application/find/CartFinder.js";
import { CartEmptier } from "../../../../../src/contexts/shop/carts/application/empty/CartEmptier.js";
import { InMemoryCartRepository } from "../../../../../src/contexts/shop/carts/infrastructure/InMemoryCartRepository.js";
import { CartMother } from "../../carts/domain/CartMother.js";
import { UuidMother } from "../../../shared/domain/UuidMother.js";

function scenario() {
  const repository = new InMemoryCartRepository();
  const carts = new InProcessOrderCarts(new CartFinder(repository), new CartEmptier(repository));
  return { repository, carts };
}

describe("InProcessOrderCarts should", () => {
  it("map an existing cart to the orders module's own view of it", async () => {
    const { repository, carts } = scenario();
    const cart = CartMother.withItem(UuidMother.create(), 2);
    await repository.save(cart);

    const found = await carts.search(new OrderCartId(cart.id.value));

    assert.deepEqual(found.toPrimitives(), cart.toPrimitives());
  });

  it("return null when the cart does not exist", async () => {
    const { carts } = scenario();

    assert.equal(await carts.search(new OrderCartId(UuidMother.create())), null);
  });

  it("empty an existing cart through the carts module", async () => {
    const { repository, carts } = scenario();
    const cart = CartMother.withItem(UuidMother.create(), 1);
    await repository.save(cart);

    await carts.empty(new OrderCartId(cart.id.value));

    const updated = await repository.search(cart.id);
    assert.deepEqual(updated.toPrimitives().items, []);
  });
});
