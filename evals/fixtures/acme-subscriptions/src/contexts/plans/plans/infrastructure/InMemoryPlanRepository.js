import { PlanRepository } from "../domain/PlanRepository.js";
import { Plan } from "../domain/Plan.js";

export class InMemoryPlanRepository extends PlanRepository {
  constructor() {
    super();
    this.plans = new Map();
  }

  async insertIfAbsent(plan) {
    const existing = this.plans.get(plan.id.value);
    if (existing !== undefined) return Plan.fromPrimitives(existing);
    this.plans.set(plan.id.value, plan.toPrimitives());
    return null;
  }

  async save(plan) {
    this.plans.set(plan.id.value, plan.toPrimitives());
  }

  async search(id) {
    const primitives = this.plans.get(id.value);
    return primitives === undefined ? null : Plan.fromPrimitives(primitives);
  }

  async searchAll() {
    return [...this.plans.values()].map(Plan.fromPrimitives);
  }
}
