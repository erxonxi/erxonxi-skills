import { PlanBundleCreatedDomainEvent } from "../../../../../src/contexts/plans/bundles/domain/PlanBundleCreatedDomainEvent.js";
import { PlanBundleMother } from "./PlanBundleMother.js";

export class PlanBundleCreatedDomainEventMother {
  static fromBundle(bundle) {
    const { id, name, bundlePriceCents, currency, plans } = bundle.toPrimitives();
    return new PlanBundleCreatedDomainEvent(
      id,
      name,
      bundlePriceCents,
      currency,
      plans.map((plan) => plan.planId),
    );
  }

  static create(overrides = {}) {
    return PlanBundleCreatedDomainEventMother.fromBundle(PlanBundleMother.create(overrides));
  }
}
