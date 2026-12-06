import { CatalogItem } from "../../../../../src/contexts/shop/shared/domain/CatalogItem.js";
import { UuidMother } from "../../../shared/domain/UuidMother.js";

export class CatalogItemMother {
  static create(overrides) {
    const { id, name, priceCents, currency } = {
      id: UuidMother.create(),
      name: `item-${Math.floor(Math.random() * 1000)}`,
      priceCents: Math.floor(Math.random() * 10000) + 1,
      currency: "EUR",
      ...overrides,
    };
    return CatalogItem.create(id, name, priceCents, currency);
  }
}
