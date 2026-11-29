import { PlanBundle } from "../../../../../src/contexts/plans/bundles/domain/PlanBundle.js";
import { UuidMother } from "../../../shared/domain/UuidMother.js";
import { BundlePlanMother } from "./BundlePlanMother.js";

export class PlanBundleMother {
  static create(overrides = {}) {
    const first = BundlePlanMother.create({ name: "Core Plan", priceCents: 2000 }).toPrimitives();
    const second = BundlePlanMother.create({ name: "Analytics Addon", priceCents: 1000 }).toPrimitives();
    return PlanBundle.fromPrimitives({
      id: UuidMother.create(),
      name: `Growth Suite ${Math.floor(Math.random() * 1000)}`,
      bundlePriceCents: 2500,
      currency: "EUR",
      plans: [first, second],
      ...overrides,
    });
  }

  static withArchivedPlan(overrides = {}) {
    const active = BundlePlanMother.create({ name: "Core Plan", priceCents: 2000, active: true }).toPrimitives();
    const archived = BundlePlanMother.archived({ name: "Legacy Addon", priceCents: 1000 }).toPrimitives();
    return PlanBundleMother.create({ plans: [active, archived], ...overrides });
  }
}
