import { SubscriptionActivatedDomainEvent } from "../../../../../src/contexts/billing/subscriptions/domain/SubscriptionActivatedDomainEvent.js";
import { SubscriptionMother } from "./SubscriptionMother.js";

export class SubscriptionActivatedDomainEventMother {
  static fromSubscription(subscription) {
    const { id, accountId, subscriberEmail, planId, planName, priceCents, currency, version, billingInterval } =
      subscription.toPrimitives();
    return new SubscriptionActivatedDomainEvent(
      id,
      accountId,
      subscriberEmail,
      planId,
      planName,
      priceCents,
      currency,
      version,
      billingInterval,
    );
  }

  static create(overrides = {}) {
    return SubscriptionActivatedDomainEventMother.fromSubscription(SubscriptionMother.create(overrides));
  }
}
