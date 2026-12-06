import { DomainEvent } from "../../../shared/domain/DomainEvent.js";

export class PlanArchivedDomainEvent extends DomainEvent {
  static EVENT_NAME = "acme.plans.plan.archived";

  constructor(aggregateId, name, billingInterval, priceCents, currency) {
    super(PlanArchivedDomainEvent.EVENT_NAME, aggregateId, {
      name,
      billingInterval,
      priceCents,
      currency,
    });
    this.name = name;
    this.billingInterval = billingInterval;
    this.priceCents = priceCents;
    this.currency = currency;
  }
}
