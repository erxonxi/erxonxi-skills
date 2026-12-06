import { DomainError } from "../../../shared/domain/DomainError.js";

export class SubscriptionDoesNotExistError extends DomainError {
  constructor(id) {
    super(`Subscription <${id}> does not exist`);
    this.id = id;
  }
}
