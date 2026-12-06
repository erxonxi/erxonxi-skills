import { DomainEvent } from "../../../shared/domain/DomainEvent.js";

export class PlanBundleCreatedDomainEvent extends DomainEvent {
  static EVENT_NAME = "acme.plans.bundle.created";

  constructor(aggregateId, name, bundlePriceCents, currency, planIds) {
    super(PlanBundleCreatedDomainEvent.EVENT_NAME, aggregateId, {
      name,
      bundlePriceCents,
      currency,
      planIds,
    });
    this.name = name;
    this.bundlePriceCents = bundlePriceCents;
    this.currency = currency;
    this.planIds = planIds;
  }
}
