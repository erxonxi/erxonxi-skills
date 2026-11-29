import { DomainError } from "../../../shared/domain/DomainError.js";

export class SubscriptionAlreadyExistsError extends DomainError {
  constructor(id) {
    super(`Subscription <${id}> already exists with different content`);
    this.id = id;
  }
}
