import { OrderCart } from "../../../../../src/contexts/shop/orders/domain/OrderCart.js";
import { UuidMother } from "../../../shared/domain/UuidMother.js";

export class OrderCartMother {
  static create(overrides) {
    return OrderCart.fromPrimitives({
      id: UuidMother.create(),
      shopperEmail: `shopper${Math.floor(Math.random() * 1000)}@example.com`,
      items: [],
      ...overrides,
    });
  }

  static withItem(itemId, quantity) {
    return OrderCartMother.create({ items: [{ itemId, quantity }] });
  }
}
