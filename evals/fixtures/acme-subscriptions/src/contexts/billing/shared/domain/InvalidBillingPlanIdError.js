import { DomainError } from "../../../shared/domain/DomainError.js";

export class InvalidBillingPlanIdError extends DomainError {
  constructor(value) {
    super(`<${value}> is not a valid billing plan id`);
    this.value = value;
  }
}
