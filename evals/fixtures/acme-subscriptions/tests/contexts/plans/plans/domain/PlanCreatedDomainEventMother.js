import { PlanCreatedDomainEvent } from "../../../../../src/contexts/plans/plans/domain/PlanCreatedDomainEvent.js";
import { PlanMother } from "./PlanMother.js";

export class PlanCreatedDomainEventMother {
  static fromPlan(plan) {
    const { id, name, billingInterval, priceCents, currency, status } = plan.toPrimitives();
    return new PlanCreatedDomainEvent(id, name, billingInterval, priceCents, currency, status);
  }

  static create(overrides = {}) {
    return PlanCreatedDomainEventMother.fromPlan(PlanMother.create(overrides));
  }
}
