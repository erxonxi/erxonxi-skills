import { PlanDoesNotExistError } from "./PlanDoesNotExistError.js";

export class ExistingPlanFinder {
  constructor(repository) {
    this.repository = repository;
  }

  async find(id) {
    const plan = await this.repository.search(id);
    if (plan === null) {
      throw new PlanDoesNotExistError(id.value);
    }
    return plan;
  }
}
