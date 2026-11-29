import { PlanArchivedDomainEvent } from "../../../../../src/contexts/plans/plans/domain/PlanArchivedDomainEvent.js";
import { PlanMother } from "./PlanMother.js";

export class PlanArchivedDomainEventMother {
  static fromPlan(plan) {
    const { id, name, billingInterval, priceCents, currency } = plan.toPrimitives();
    return new PlanArchivedDomainEvent(id, name, billingInterval, priceCents, currency);
  }

  static create(overrides = {}) {
    return PlanArchivedDomainEventMother.fromPlan(PlanMother.create(overrides));
  }
}
