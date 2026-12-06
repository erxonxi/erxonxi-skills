import { CartId } from "../../domain/CartId.js";
import { ExistingCartFinder } from "../../domain/ExistingCartFinder.js";

export class CartEmptier {
  constructor(repository) {
    this.repository = repository;
    this.finder = new ExistingCartFinder(repository);
  }

  async empty(id) {
    const cart = await this.finder.find(new CartId(id));
    cart.checkout();
    await this.repository.save(cart);
  }
}
