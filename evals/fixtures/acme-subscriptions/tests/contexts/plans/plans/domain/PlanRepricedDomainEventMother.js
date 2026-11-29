import { PlanRepricedDomainEvent } from "../../../../../src/contexts/plans/plans/domain/PlanRepricedDomainEvent.js";
import { UuidMother } from "../../../shared/domain/UuidMother.js";

export class PlanRepricedDomainEventMother {
  static create(overrides = {}) {
    const {
      aggregateId = UuidMother.create(),
      previousPriceCents = 2900,
      newPriceCents = 3900,
      currency = "EUR",
    } = overrides;
    return new PlanRepricedDomainEvent(aggregateId, previousPriceCents, newPriceCents, currency);
  }
}
