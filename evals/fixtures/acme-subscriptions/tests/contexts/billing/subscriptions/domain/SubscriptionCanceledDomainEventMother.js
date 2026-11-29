import { SubscriptionCanceledDomainEvent } from "../../../../../src/contexts/billing/subscriptions/domain/SubscriptionCanceledDomainEvent.js";
import { SubscriptionMother } from "./SubscriptionMother.js";

export class SubscriptionCanceledDomainEventMother {
  static fromSubscription(subscription, version) {
    const { id, accountId, planId, subscriberEmail } = subscription.toPrimitives();
    return new SubscriptionCanceledDomainEvent(id, accountId, planId, subscriberEmail, version);
  }

  static create(overrides = {}) {
    const subscription = SubscriptionMother.create(overrides);
    return SubscriptionCanceledDomainEventMother.fromSubscription(subscription, overrides.version ?? 2);
  }
}
