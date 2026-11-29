import { ProductRepository } from "../domain/ProductRepository.js";
import { Product } from "../domain/Product.js";

export class InMemoryProductRepository extends ProductRepository {
  constructor() {
    super();
    this.products = new Map();
  }

  async save(product) {
    this.products.set(product.id.value, product.toPrimitives());
  }

  async search(id) {
    const primitives = this.products.get(id.value);
    return primitives === undefined ? null : Product.fromPrimitives(primitives);
  }

  async searchAll() {
    return [...this.products.values()].map(Product.fromPrimitives);
  }
}
