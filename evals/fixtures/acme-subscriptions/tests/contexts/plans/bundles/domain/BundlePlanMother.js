import { BundlePlan } from "../../../../../src/contexts/plans/bundles/domain/BundlePlan.js";
import { UuidMother } from "../../../shared/domain/UuidMother.js";

export class BundlePlanMother {
  static create(overrides = {}) {
    return BundlePlan.fromPrimitives({
      planId: UuidMother.create(),
      name: `Included Plan ${Math.floor(Math.random() * 1000)}`,
      priceCents: 2000,
      currency: "EUR",
      active: true,
      ...overrides,
    });
  }

  static archived(overrides = {}) {
    return BundlePlanMother.create({ active: false, ...overrides });
  }
}
