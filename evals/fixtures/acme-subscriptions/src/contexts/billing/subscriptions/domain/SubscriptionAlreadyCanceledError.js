import { DomainError } from "../../../shared/domain/DomainError.js";

export class SubscriptionAlreadyCanceledError extends DomainError {
  constructor(id) {
    super(`Subscription <${id}> is already canceled`);
    this.id = id;
  }
}
