import { SubscriptionDoesNotExistError } from "./SubscriptionDoesNotExistError.js";

export class ExistingSubscriptionFinder {
  constructor(repository) {
    this.repository = repository;
  }

  async find(id) {
    const subscription = await this.repository.search(id);
    if (subscription === null) {
      throw new SubscriptionDoesNotExistError(id.value);
    }
    return subscription;
  }
}
