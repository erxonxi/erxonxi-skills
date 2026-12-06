import { DomainError } from "../../../shared/domain/DomainError.js";

export class InvalidCatalogItemNameError extends DomainError {
  constructor(value) {
    super(`<${value}> is not a valid catalog item name`);
    this.value = value;
  }
}
