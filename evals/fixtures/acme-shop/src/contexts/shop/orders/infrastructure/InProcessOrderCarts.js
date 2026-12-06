import { OrderCarts } from "../domain/OrderCarts.js";
import { OrderCart } from "../domain/OrderCart.js";

/** Adapter of orders' own cart port: calls the carts module's public use cases and maps primitives. */
export class InProcessOrderCarts extends OrderCarts {
  constructor(cartFinder, cartEmptier) {
    super();
    this.cartFinder = cartFinder;
    this.cartEmptier = cartEmptier;
  }

  async search(id) {
    try {
      const cart = await this.cartFinder.find(id.value);
      return OrderCart.fromPrimitives(cart);
    } catch (error) {
      if (error.name === "CartDoesNotExistError") return null;
      throw error;
    }
  }

  async empty(id) {
    await this.cartEmptier.empty(id.value);
  }
}
