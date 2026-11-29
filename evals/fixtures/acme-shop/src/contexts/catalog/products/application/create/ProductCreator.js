import { Product } from "../../domain/Product.js";
import { ProductAlreadyExistsError } from "../../domain/ProductAlreadyExistsError.js";

export class ProductCreator {
  constructor(repository) {
    this.repository = repository;
  }

  async create(id, name, priceCents, stock) {
    const product = Product.create(id, name, priceCents, stock);
    const existing = await this.repository.search(product.id);
    if (existing !== null) {
      if (existing.hasSameContent(product)) return;
      throw new ProductAlreadyExistsError(id);
    }
    await this.repository.save(product);
  }
}
