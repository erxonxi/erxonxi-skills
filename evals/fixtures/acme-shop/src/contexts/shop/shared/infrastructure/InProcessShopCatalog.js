import { ShopCatalog } from "../domain/ShopCatalog.js";
import { CatalogItem } from "../domain/CatalogItem.js";

/** Adapter of the shop's own port: calls the public use case of the catalog and maps its response. */
export class InProcessShopCatalog extends ShopCatalog {
  constructor(productFinder) {
    super();
    this.productFinder = productFinder;
  }

  async search(id) {
    try {
      const product = await this.productFinder.find(id.value);
      return CatalogItem.create(product.id, product.name, product.priceCents, "EUR");
    } catch (error) {
      if (error.name === "ProductDoesNotExistError") return null;
      throw error;
    }
  }
}
