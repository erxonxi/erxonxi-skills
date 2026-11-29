import { CartId } from "../../domain/CartId.js";
import { ExistingCartFinder } from "../../domain/ExistingCartFinder.js";

export class CartFinder {
  constructor(repository) {
    this.finder = new ExistingCartFinder(repository);
  }

  async find(id) {
    const cart = await this.finder.find(new CartId(id));
    return cart.toPrimitives();
  }
}
