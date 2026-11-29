import { DomainError } from "../../../shared/domain/DomainError.js";

export class SubscriptionConcurrentModificationError extends DomainError {
  constructor(id, expectedVersion, actualVersion) {
    super(`Subscription <${id}> version conflict: expected <${expectedVersion}>, actual <${actualVersion}>`);
    this.id = id;
    this.expectedVersion = expectedVersion;
    this.actualVersion = actualVersion;
  }
}
