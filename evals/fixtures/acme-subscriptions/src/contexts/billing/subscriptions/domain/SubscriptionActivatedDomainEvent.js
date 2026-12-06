import { DomainEvent } from "../../../shared/domain/DomainEvent.js";

export class SubscriptionActivatedDomainEvent extends DomainEvent {
  static EVENT_NAME = "acme.billing.subscription.activated";

  constructor(aggregateId, accountId, subscriberEmail, planId, planName, priceCents, currency, version, billingInterval) {
    super(SubscriptionActivatedDomainEvent.EVENT_NAME, aggregateId, {
      accountId,
      subscriberEmail,
      planId,
      planName,
      priceCents,
      currency,
      billingInterval: billingInterval ?? "monthly",
      version,
    });
    this.accountId = accountId;
    this.subscriberEmail = subscriberEmail;
    this.planId = planId;
    this.planName = planName;
    this.priceCents = priceCents;
    this.currency = currency;
    this.billingInterval = this.attributes.billingInterval;
    this.version = version;
  }
}
