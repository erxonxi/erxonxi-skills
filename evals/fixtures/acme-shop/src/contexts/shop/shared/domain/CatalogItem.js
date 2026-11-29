import { Money } from "../../../shared/domain/Money.js";
import { CatalogItemId } from "./CatalogItemId.js";
import { CatalogItemName } from "./CatalogItemName.js";

export class CatalogItem {
  constructor(id, name, price) {
    this.id = id;
    this.name = name;
    this.price = price;
  }

  static create(id, name, priceCents, currency) {
    return new CatalogItem(
      new CatalogItemId(id),
      new CatalogItemName(name),
      Money.fromCents(priceCents, currency),
    );
  }

  toPrimitives() {
    return {
      id: this.id.value,
      name: this.name.value,
      priceCents: this.price.cents,
      currency: this.price.currency,
    };
  }
}
