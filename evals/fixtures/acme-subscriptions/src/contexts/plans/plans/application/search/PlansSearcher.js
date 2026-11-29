import { PlanStatus } from "../../domain/PlanStatus.js";

export class PlansSearcher {
  constructor(repository) {
    this.repository = repository;
  }

  async search(status) {
    const wantedStatus = status === null ? null : new PlanStatus(status);
    const plans = await this.repository.searchAll();
    const filtered = wantedStatus === null ? plans : plans.filter((plan) => plan.status.equals(wantedStatus));
    return filtered.map((plan) => plan.toPrimitives());
  }
}
