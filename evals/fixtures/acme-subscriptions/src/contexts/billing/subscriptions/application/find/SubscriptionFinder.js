import { SubscriptionId } from "../../domain/SubscriptionId.js";
import { ExistingSubscriptionFinder } from "../../domain/ExistingSubscriptionFinder.js";

export class SubscriptionFinder {
  constructor(repository) {
    this.finder = new ExistingSubscriptionFinder(repository);
  }

  async find(id) {
    const subscription = await this.finder.find(new SubscriptionId(id));
    return subscription.toPrimitives();
  }
}
