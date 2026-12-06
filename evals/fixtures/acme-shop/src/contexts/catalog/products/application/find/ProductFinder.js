import { ProductId } from "../../domain/ProductId.js";
import { ExistingProductFinder } from "../../domain/ExistingProductFinder.js";

export class ProductFinder {
  constructor(repository) {
    this.finder = new ExistingProductFinder(repository);
  }

  async find(id) {
    const product = await this.finder.find(new ProductId(id));
    return product.toPrimitives();
  }
}
