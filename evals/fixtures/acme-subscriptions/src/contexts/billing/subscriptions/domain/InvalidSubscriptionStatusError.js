import { DomainError } from "../../../shared/domain/DomainError.js";

export class InvalidSubscriptionStatusError extends DomainError {
  constructor(value) {
    super(`<${value}> is not a valid subscription status`);
    this.value = value;
  }
}
