import { DomainEvent } from "../../../shared/domain/DomainEvent.js";

export class PlanCreatedDomainEvent extends DomainEvent {
  static EVENT_NAME = "acme.plans.plan.created";

  constructor(aggregateId, name, billingInterval, priceCents, currency, status) {
    super(PlanCreatedDomainEvent.EVENT_NAME, aggregateId, {
      name,
      billingInterval,
      priceCents,
      currency,
      status,
    });
    this.name = name;
    this.billingInterval = billingInterval;
    this.priceCents = priceCents;
    this.currency = currency;
    this.status = status;
  }
}
