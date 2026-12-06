/**
 * Port owned by the shop context. Implementations: InProcessShopCatalog.
 *
 * search(id: CatalogItemId): Promise<CatalogItem | null>
 */
export class ShopCatalog {
  async search(_id) { throw new Error("not implemented"); }
}
