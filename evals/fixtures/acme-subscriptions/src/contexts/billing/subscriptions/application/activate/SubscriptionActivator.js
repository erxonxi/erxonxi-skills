import { AccountId } from "../../../shared/domain/AccountId.js";
import { SubscriberEmail } from "../../../shared/domain/SubscriberEmail.js";
import { BillingPlanId } from "../../../shared/domain/BillingPlanId.js";
import { BillingPlanDoesNotExistError } from "../../../shared/domain/BillingPlanDoesNotExistError.js";
import { Subscription } from "../../domain/Subscription.js";
import { SubscriptionId } from "../../domain/SubscriptionId.js";
import { SubscriptionAlreadyExistsError } from "../../domain/SubscriptionAlreadyExistsError.js";
import { SubscriptionConcurrentModificationError } from "../../domain/SubscriptionConcurrentModificationError.js";

export class SubscriptionActivator {
  constructor(repository, billingPlans, eventBus) {
    this.repository = repository;
    this.billingPlans = billingPlans;
    this.eventBus = eventBus;
  }

  async activate(id, accountId, subscriberEmail, planId) {
    const subscriptionId = new SubscriptionId(id);
    new AccountId(accountId);
    new SubscriberEmail(subscriberEmail);
    const billingPlanId = new BillingPlanId(planId);

    const existing = await this.repository.search(subscriptionId);
    if (existing !== null) {
      this.ensureSameContent(existing, accountId, subscriberEmail, planId);
      return;
    }

    const billingPlan = await this.billingPlans.search(billingPlanId);
    if (billingPlan === null) {
      throw new BillingPlanDoesNotExistError(planId);
    }

    const subscription = Subscription.activate(id, accountId, subscriberEmail, billingPlan);
    try {
      await this.repository.save(subscription, () => this.eventBus.publish(subscription.pullDomainEvents()));
    } catch (error) {
      if (!(error instanceof SubscriptionConcurrentModificationError)) throw error;
      const winner = await this.repository.search(subscriptionId);
      if (winner === null) throw error;
      this.ensureSameContent(winner, accountId, subscriberEmail, planId);
    }
  }

  ensureSameContent(subscription, accountId, subscriberEmail, planId) {
    if (!subscription.hasSameContent(accountId, subscriberEmail, planId)) {
      throw new SubscriptionAlreadyExistsError(subscription.id.value);
    }
  }
}
