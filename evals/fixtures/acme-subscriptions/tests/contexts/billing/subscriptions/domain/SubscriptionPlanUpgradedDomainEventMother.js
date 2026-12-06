import { SubscriptionPlanUpgradedDomainEvent } from "../../../../../src/contexts/billing/subscriptions/domain/SubscriptionPlanUpgradedDomainEvent.js";
import { UuidMother } from "../../../shared/domain/UuidMother.js";

export class SubscriptionPlanUpgradedDomainEventMother {
  static create(overrides = {}) {
    const {
      aggregateId = UuidMother.create(),
      accountId = UuidMother.create(),
      subscriberEmail = "billing@acme.example",
      previousPlanId = UuidMother.create(),
      newPlanId = UuidMother.create(),
      newPlanName = "Enterprise Monthly",
      priceCents = 9900,
      currency = "EUR",
      version = 2,
      billingInterval = "monthly",
    } = overrides;
    return new SubscriptionPlanUpgradedDomainEvent(
      aggregateId,
      accountId,
      subscriberEmail,
      previousPlanId,
      newPlanId,
      newPlanName,
      priceCents,
      currency,
      version,
      billingInterval,
    );
  }
}
