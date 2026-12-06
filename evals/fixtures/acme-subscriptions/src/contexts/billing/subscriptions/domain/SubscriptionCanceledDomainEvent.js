import { DomainEvent } from "../../../shared/domain/DomainEvent.js";

export class SubscriptionCanceledDomainEvent extends DomainEvent {
  static EVENT_NAME = "acme.billing.subscription.canceled";

  constructor(aggregateId, accountId, planId, subscriberEmail, version) {
    super(SubscriptionCanceledDomainEvent.EVENT_NAME, aggregateId, {
      accountId,
      planId,
      subscriberEmail,
      version,
    });
    this.accountId = accountId;
    this.planId = planId;
    this.subscriberEmail = subscriberEmail;
    this.version = version;
  }
}
