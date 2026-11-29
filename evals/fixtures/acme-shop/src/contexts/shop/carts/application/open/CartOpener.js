import { Cart } from "../../domain/Cart.js";
import { CartAlreadyExistsError } from "../../domain/CartAlreadyExistsError.js";

export class CartOpener {
  constructor(repository) {
    this.repository = repository;
  }

  async open(id, shopperEmail) {
    const cart = Cart.open(id, shopperEmail);
    const existing = await this.repository.search(cart.id);
    if (existing !== null) {
      if (existing.hasSameContent(cart)) return;
      throw new CartAlreadyExistsError(id);
    }
    await this.repository.save(cart);
  }
}
