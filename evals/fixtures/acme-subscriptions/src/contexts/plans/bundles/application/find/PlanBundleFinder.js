import { PlanBundleId } from "../../domain/PlanBundleId.js";
import { PlanBundleDoesNotExistError } from "../../domain/PlanBundleDoesNotExistError.js";

export class PlanBundleFinder {
  constructor(repository) {
    this.repository = repository;
  }

  async find(id) {
    const bundle = await this.repository.search(new PlanBundleId(id));
    if (bundle === null) {
      throw new PlanBundleDoesNotExistError(id);
    }
    const allocated = bundle.allocatePrice();
    return {
      ...bundle.toPrimitives(),
      displayable: bundle.isDisplayable(),
      allocatedPlanPrices: bundle.plans.map((plan, index) => ({
        planId: plan.planId.value,
        priceCents: allocated[index].cents,
        currency: allocated[index].currency,
      })),
    };
  }
}
