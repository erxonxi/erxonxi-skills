import { BillingPlans } from "../domain/BillingPlans.js";
import { BillingPlan } from "../domain/BillingPlan.js";

/** Thin cross-context ACL: calls PlanFinder and returns a pure DTO without business rules or DomainError imports. */
export class InProcessBillingPlans extends BillingPlans {
  constructor(planFinder) {
    super();
    this.planFinder = planFinder;
  }

  async search(planId) {
    const plan = await this.planFinder.findOptional(planId.value);
    if (plan === null) return null;

    return BillingPlan.create(
      plan.id,
      plan.name,
      plan.priceCents,
      plan.currency,
      plan.status === "active",
      plan.billingInterval,
    );
  }
}
