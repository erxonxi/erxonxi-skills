import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { InProcessShopCatalog } from "../../../../../src/contexts/shop/shared/infrastructure/InProcessShopCatalog.js";
import { CatalogItemId } from "../../../../../src/contexts/shop/shared/domain/CatalogItemId.js";
import { ProductFinder } from "../../../../../src/contexts/catalog/products/application/find/ProductFinder.js";
import { InMemoryProductRepository } from "../../../../../src/contexts/catalog/products/infrastructure/InMemoryProductRepository.js";
import { ProductMother } from "../../../catalog/products/domain/ProductMother.js";
import { UuidMother } from "../../../shared/domain/UuidMother.js";

describe("InProcessShopCatalog should", () => {
  it("map a catalog product to the shop's own view of it", async () => {
    const repository = new InMemoryProductRepository();
    const product = ProductMother.create();
    await repository.save(product);

    const item = await new InProcessShopCatalog(new ProductFinder(repository)).search(new CatalogItemId(product.id.value));

    assert.deepEqual(item.toPrimitives(), {
      id: product.id.value,
      name: product.name.value,
      priceCents: product.price.cents,
      currency: "EUR",
    });
  });

  it("return null when the product does not exist", async () => {
    const catalog = new InProcessShopCatalog(new ProductFinder(new InMemoryProductRepository()));

    assert.equal(await catalog.search(new CatalogItemId(UuidMother.create())), null);
  });
});
