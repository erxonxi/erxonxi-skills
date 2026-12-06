import { SubscriptionId } from "../../domain/SubscriptionId.js";
import { ExistingSubscriptionFinder } from "../../domain/ExistingSubscriptionFinder.js";

export class SubscriptionCanceler {
  constructor(repository, eventBus) {
    this.repository = repository;
    this.finder = new ExistingSubscriptionFinder(repository);
    this.eventBus = eventBus;
  }

  async cancel(id) {
    const subscription = await this.finder.find(new SubscriptionId(id));
    subscription.cancel();
    const events = subscription.pullDomainEvents();
    if (events.length === 0) {
      return;
    }
    await this.repository.save(subscription, () => this.eventBus.publish(events));
  }
}
