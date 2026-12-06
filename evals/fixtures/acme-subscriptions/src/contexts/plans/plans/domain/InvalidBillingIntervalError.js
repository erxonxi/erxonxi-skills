import { DomainError } from "../../../shared/domain/DomainError.js";

export class InvalidBillingIntervalError extends DomainError {
  constructor(value) {
    super(`<${value}> is not a valid billing interval`);
    this.value = value;
  }
}
