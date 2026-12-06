import { DomainEvent } from "../../../shared/domain/DomainEvent.js";

export class PlanRepricedDomainEvent extends DomainEvent {
  static EVENT_NAME = "acme.plans.plan.repriced";

  constructor(aggregateId, previousPriceCents, newPriceCents, currency) {
    super(PlanRepricedDomainEvent.EVENT_NAME, aggregateId, {
      previousPriceCents,
      newPriceCents,
      currency,
    });
    this.previousPriceCents = previousPriceCents;
    this.newPriceCents = newPriceCents;
    this.currency = currency;
  }
}
