import { DomainError } from "../../../shared/domain/DomainError.js";

export class InvalidRestockedProductIdError extends DomainError {
  constructor(value) {
    super(`<${value}> is not a valid restocked product id`);
    this.value = value;
  }
}
