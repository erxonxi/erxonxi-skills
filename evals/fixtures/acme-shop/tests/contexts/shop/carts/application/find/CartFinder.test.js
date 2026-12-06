import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CartFinder } from "../../../../../../src/contexts/shop/carts/application/find/CartFinder.js";
import { CartDoesNotExistError } from "../../../../../../src/contexts/shop/carts/domain/CartDoesNotExistError.js";
import { CartMother } from "../../domain/CartMother.js";
import { MockCartRepository } from "../../domain/MockCartRepository.js";
import { UuidMother } from "../../../../shared/domain/UuidMother.js";

describe("CartFinder should", () => {
  it("find an existing cart", async () => {
    const repository = new MockCartRepository();
    const cart = CartMother.withItem(UuidMother.create(), 2);
    repository.shouldSearch(cart);

    const found = await new CartFinder(repository).find(cart.id.value);

    assert.deepEqual(found, cart.toPrimitives());
  });

  it("fail when the cart does not exist", async () => {
    const repository = new MockCartRepository();
    repository.shouldSearchAndReturnNull();

    await assert.rejects(new CartFinder(repository).find(UuidMother.create()), CartDoesNotExistError);
  });
});
