import { PlanId } from "../../../shared/domain/PlanId.js";
import { PlanBundleId } from "../../domain/PlanBundleId.js";
import { PlanBundle } from "../../domain/PlanBundle.js";
import { PlanBundleAlreadyExistsError } from "../../domain/PlanBundleAlreadyExistsError.js";
import { BundlePlanDoesNotExistError } from "../../domain/BundlePlanDoesNotExistError.js";
import { InvalidPlanBundlePlansError } from "../../domain/InvalidPlanBundlePlansError.js";

export class PlanBundleCreator {
  constructor(repository, bundlePlans, eventBus) {
    this.repository = repository;
    this.bundlePlans = bundlePlans;
    this.eventBus = eventBus;
  }

  async create(id, name, bundlePriceCents, currency, planIds) {
    const existing = await this.repository.search(new PlanBundleId(id));
    if (existing !== null) {
      this.ensureSameContent(existing, name, bundlePriceCents, currency, planIds);
      return;
    }

    if (!Array.isArray(planIds)) {
      throw new InvalidPlanBundlePlansError("planIds must be an array");
    }
    const resolvedPlans = [];
    for (const rawPlanId of planIds) {
      const planId = new PlanId(rawPlanId);
      const bundlePlan = await this.bundlePlans.search(planId);
      if (bundlePlan === null) {
        throw new BundlePlanDoesNotExistError(planId.value);
      }
      resolvedPlans.push(bundlePlan);
    }

    const bundle = PlanBundle.create(id, name, bundlePriceCents, currency, resolvedPlans);
    const concurrent = await this.repository.insertIfAbsent(bundle);
    if (concurrent !== null) {
      this.ensureSameContent(concurrent, name, bundlePriceCents, currency, planIds);
      return;
    }
    await this.eventBus.publish(bundle.pullDomainEvents());
  }

  ensureSameContent(bundle, name, bundlePriceCents, currency, planIds) {
    if (!bundle.hasSameContent(name, bundlePriceCents, currency, planIds)) {
      throw new PlanBundleAlreadyExistsError(bundle.id.value);
    }
  }
}
