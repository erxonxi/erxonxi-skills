import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CartEmptier } from "../../../../../../src/contexts/shop/carts/application/empty/CartEmptier.js";
import { CartDoesNotExistError } from "../../../../../../src/contexts/shop/carts/domain/CartDoesNotExistError.js";
import { EmptyCartError } from "../../../../../../src/contexts/shop/carts/domain/EmptyCartError.js";
import { CartMother } from "../../domain/CartMother.js";
import { MockCartRepository } from "../../domain/MockCartRepository.js";
import { UuidMother } from "../../../../shared/domain/UuidMother.js";

describe("CartEmptier should", () => {
  it("empty an existing cart with items", async () => {
    const repository = new MockCartRepository();
    const cart = CartMother.withItem(UuidMother.create(), 2);
    const expected = CartMother.create({ ...cart.toPrimitives(), items: [] });
    repository.shouldSearch(cart);

    await new CartEmptier(repository).empty(cart.id.value);

    repository.assertSaved(expected);
  });

  it("fail when the cart does not exist", async () => {
    const repository = new MockCartRepository();
    repository.shouldSearchAndReturnNull();

    await assert.rejects(new CartEmptier(repository).empty(UuidMother.create()), CartDoesNotExistError);
    repository.assertNothingSaved();
  });

  it("fail when the cart is already empty", async () => {
    const repository = new MockCartRepository();
    const cart = CartMother.create();
    repository.shouldSearch(cart);

    await assert.rejects(new CartEmptier(repository).empty(cart.id.value), EmptyCartError);
    repository.assertNothingSaved();
  });
});
