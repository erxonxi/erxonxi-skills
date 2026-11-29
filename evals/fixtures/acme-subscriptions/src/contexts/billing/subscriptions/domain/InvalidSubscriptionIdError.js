import { DomainError } from "../../../shared/domain/DomainError.js";

export class InvalidSubscriptionIdError extends DomainError {
  constructor(value) {
    super(`<${value}> is not a valid subscription id`);
    this.value = value;
  }
}
