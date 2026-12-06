import { DomainError } from "../../../shared/domain/DomainError.js";

export class InvalidConfirmedOrderIdError extends DomainError {
  constructor(value) {
    super(`<${value}> is not a valid confirmed order id`);
    this.value = value;
  }
}
