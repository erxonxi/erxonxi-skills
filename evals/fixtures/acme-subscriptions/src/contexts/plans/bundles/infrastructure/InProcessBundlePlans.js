import { BundlePlans } from "../domain/BundlePlans.js";
import { BundlePlan } from "../domain/BundlePlan.js";

/** Thin sibling-module adapter: delegates to PlanFinder and maps to BundlePlan without DomainError imports. */
export class InProcessBundlePlans extends BundlePlans {
  constructor(planFinder) {
    super();
    this.planFinder = planFinder;
  }

  async search(planId) {
    try {
      const plan = await this.planFinder.find(planId.value);
      return BundlePlan.create(
        plan.id,
        plan.name,
        plan.priceCents,
        plan.currency,
        plan.status === "active",
      );
    } catch (error) {
      if (error.name === "PlanDoesNotExistError") {
        return null;
      }
      throw error;
    }
  }
}
