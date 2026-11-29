import { InvalidCatalogItemNameError } from "./InvalidCatalogItemNameError.js";

const MAX_LENGTH = 100;

export class CatalogItemName {
  constructor(value) {
    if (typeof value !== "string" || value.trim() === "" || value.length > MAX_LENGTH) {
      throw new InvalidCatalogItemNameError(value);
    }
    this.value = value;
  }

  equals(other) {
    return other instanceof CatalogItemName && other.value === this.value;
  }
}
