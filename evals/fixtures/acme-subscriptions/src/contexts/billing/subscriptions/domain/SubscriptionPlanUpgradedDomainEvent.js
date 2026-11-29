import { DomainEvent } from "../../../shared/domain/DomainEvent.js";

export class SubscriptionPlanUpgradedDomainEvent extends DomainEvent {
  static EVENT_NAME = "acme.billing.subscription.plan_upgraded";

  constructor(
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
  ) {
    super(SubscriptionPlanUpgradedDomainEvent.EVENT_NAME, aggregateId, {
      accountId,
      subscriberEmail,
      previousPlanId,
      newPlanId,
      newPlanName,
      priceCents,
      currency,
      billingInterval: billingInterval ?? "monthly",
      version,
    });
    this.accountId = accountId;
    this.subscriberEmail = subscriberEmail;
    this.previousPlanId = previousPlanId;
    this.newPlanId = newPlanId;
    this.newPlanName = newPlanName;
    this.priceCents = priceCents;
    this.currency = currency;
    this.billingInterval = this.attributes.billingInterval;
    this.version = version;
  }
}
