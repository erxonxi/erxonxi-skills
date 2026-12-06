import { BillingPlan } from "../../../../../src/contexts/billing/shared/domain/BillingPlan.js";
import { UuidMother } from "../../../shared/domain/UuidMother.js";

export class BillingPlanMother {
  static create(overrides = {}) {
    const {
      id = UuidMother.create(),
      name = "Pro Monthly",
      priceCents = 2900,
      currency = "EUR",
      active = true,
      billingInterval = "monthly",
    } = overrides;
    return BillingPlan.create(id, name, priceCents, currency, active, billingInterval);
  }

  static archived(overrides = {}) {
    return BillingPlanMother.create({ active: false, ...overrides });
  }
}
