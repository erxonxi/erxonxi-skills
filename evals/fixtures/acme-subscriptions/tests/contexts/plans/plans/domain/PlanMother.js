import { Plan } from "../../../../../src/contexts/plans/plans/domain/Plan.js";
import { UuidMother } from "../../../shared/domain/UuidMother.js";

export class PlanMother {
  static create(overrides = {}) {
    return Plan.fromPrimitives({
      id: UuidMother.create(),
      name: `Pro Plan ${Math.floor(Math.random() * 1000)}`,
      billingInterval: "monthly",
      priceCents: 2900,
      currency: "EUR",
      status: "active",
      ...overrides,
    });
  }

  static archived(overrides = {}) {
    return PlanMother.create({ status: "archived", ...overrides });
  }
}
