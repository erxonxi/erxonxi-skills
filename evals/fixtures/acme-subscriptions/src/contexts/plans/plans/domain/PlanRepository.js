/**
 * Port. Implementations: InMemoryPlanRepository.
 *
 * save(plan: Plan): Promise<void>
 * search(id: PlanId): Promise<Plan | null>
 * searchAll(): Promise<Plan[]>
 */
export class PlanRepository {
  /** Insert atomically, returning the existing aggregate on collision, or null on success. */
  async insertIfAbsent(_plan) {
    throw new Error("not implemented");
  }

  async save(_plan) {
    throw new Error("not implemented");
  }

  async search(_id) {
    throw new Error("not implemented");
  }

  async searchAll() {
    throw new Error("not implemented");
  }
}
