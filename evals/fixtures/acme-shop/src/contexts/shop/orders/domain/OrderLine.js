import { Money } from "../../../shared/domain/Money.js";
import { CatalogItemId } from "../../shared/domain/CatalogItemId.js";
import { CatalogItemName } from "../../shared/domain/CatalogItemName.js";
import { Quantity } from "../../shared/domain/Quantity.js";

/** Name and price are copied from the catalog when the order is placed, never resolved later. */
export class OrderLine {
  constructor(itemId, name, unitPrice, quantity) {
    this.itemId = itemId;
    this.name = name;
    this.unitPrice = unitPrice;
    this.quantity = quantity;
  }

  static fromPrimitives({ itemId, name, priceCents, currency, quantity }) {
    return new OrderLine(
      new CatalogItemId(itemId),
      new CatalogItemName(name),
      Money.fromCents(priceCents, currency ?? "EUR"),
      new Quantity(quantity),
    );
  }

  total() {
    return this.unitPrice.multiply(this.quantity.value);
  }

  totalCents() {
    return this.total().cents;
  }

  toPrimitives() {
    return {
      itemId: this.itemId.value,
      name: this.name.value,
      priceCents: this.unitPrice.cents,
      currency: this.unitPrice.currency,
      quantity: this.quantity.value,
    };
  }
}
