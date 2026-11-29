import { PlanId } from "../../../shared/domain/PlanId.js";

export class BundlePlanArchiveReflector {
  constructor(repository) {
    this.repository = repository;
  }

  async reflect(planId) {
    const targetPlanId = new PlanId(planId);
    const bundles = await this.repository.searchAll();
    for (const bundle of bundles) {
      await this.repository.update(bundle.id, (current) => current.markPlanArchived(targetPlanId));
    }
  }
}
