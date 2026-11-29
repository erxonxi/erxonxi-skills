import { BillingPlanId } from "../../../shared/domain/BillingPlanId.js";
import { BillingPlanDoesNotExistError } from "../../../shared/domain/BillingPlanDoesNotExistError.js";
import { SubscriptionId } from "../../domain/SubscriptionId.js";
import { ExistingSubscriptionFinder } from "../../domain/ExistingSubscriptionFinder.js";
import { SubscriptionConcurrentModificationError } from "../../domain/SubscriptionConcurrentModificationError.js";

export class SubscriptionPlanUpgrader {
  constructor(repository, billingPlans, eventBus) {
    this.repository = repository;
    this.finder = new ExistingSubscriptionFinder(repository);
    this.billingPlans = billingPlans;
    this.eventBus = eventBus;
  }

  async upgrade(id, newPlanId, expectedVersion) {
    const subscriptionId = new SubscriptionId(id);
    const targetPlanId = new BillingPlanId(newPlanId);
    const subscription = await this.finder.find(subscriptionId);

    if (!Number.isInteger(expectedVersion) || subscription.version !== expectedVersion) {
      throw new SubscriptionConcurrentModificationError(id, expectedVersion, subscription.version);
    }

    const billingPlan = await this.billingPlans.search(targetPlanId);
    if (billingPlan === null) {
      throw new BillingPlanDoesNotExistError(newPlanId);
    }

    subscription.upgradePlan(billingPlan);
    const events = subscription.pullDomainEvents();
    if (events.length === 0) {
      return;
    }

    await this.repository.save(subscription, () => this.eventBus.publish(events));
  }
}
